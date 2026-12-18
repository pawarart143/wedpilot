<?php
/**
 * REST API used by the WedPilot app (namespace wedpilot/v1). Every route needs a logged-in user
 * with wedpilot_access and a valid wp_rest nonce.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class WedPilot_REST {
	const NS = 'wedpilot/v1';

	public static function register() {
		$auth = array( __CLASS__, 'permission' );
		register_rest_route( self::NS, '/sync', array( 'methods' => 'GET', 'callback' => array( __CLASS__, 'sync' ), 'permission_callback' => $auth ) );
		register_rest_route( self::NS, '/batch', array( 'methods' => 'POST', 'callback' => array( __CLASS__, 'batch' ), 'permission_callback' => $auth ) );
		register_rest_route( self::NS, '/users', array( 'methods' => 'GET', 'callback' => array( __CLASS__, 'users' ), 'permission_callback' => $auth ) );
		register_rest_route( self::NS, '/upload', array( 'methods' => 'POST', 'callback' => array( __CLASS__, 'upload' ), 'permission_callback' => $auth ) );
		register_rest_route( self::NS, '/upload/(?P<id>\d+)', array( 'methods' => 'DELETE', 'callback' => array( __CLASS__, 'delete_upload' ), 'permission_callback' => $auth ) );
	}

	public static function permission() {
		return WedPilot_Access::can_open() ? true : new WP_Error( 'wedpilot_auth', 'Please log in with an account that has WedPilot access.', array( 'status' => 401 ) );
	}

	/** Incremental sync: every change since `since`, filtered for this user. Hidden rows come back as deletions. */
	public static function sync( WP_REST_Request $req ) {
		$since = max( 0, (int) $req->get_param( 'since' ) );
		$rows  = WedPilot_Store::changes_since( $since );
		$out   = array();
		$max   = $since;
		foreach ( $rows as $r ) {
			$max = max( $max, (int) $r->updated_at );
			$doc = null;
			if ( ! (int) $r->deleted ) {
				$d = json_decode( $r->data, true );
				if ( is_array( $d ) ) {
					$doc = WedPilot_Access::visible( $r->col, $r->id, $d );
				}
			}
			if ( null === $doc && 0 === $since ) {
				continue;
			}
			$out[] = array( 'c' => $r->col, 'i' => $r->id, 'd' => $doc );
		}
		// A client's portal totals come from finance records they cannot see: resend their weddings when those change.
		$ctx = WedPilot_Access::ctx();
		if ( $since > 0 && $ctx['client'] ) {
			$touched = false;
			foreach ( $rows as $r ) {
				if ( in_array( $r->col, array( 'bookings', 'payments', 'expenses', 'vendors' ), true ) ) {
					$touched = true;
					break;
				}
			}
			if ( $touched ) {
				foreach ( WedPilot_Store::all( 'weddings' ) as $wid => $w ) {
					$doc = WedPilot_Access::visible( 'weddings', (string) $wid, $w );
					if ( null !== $doc ) {
						$out[] = array( 'c' => 'weddings', 'i' => (string) $wid, 'd' => $doc );
					}
				}
			}
		}
		if ( 0 === $since && wp_rand( 1, 50 ) === 1 ) {
			WedPilot_Store::purge_tombstones();
		}
		return rest_ensure_response( array( 'since' => $max, 'changes' => $out ) );
	}

	/**
	 * Apply writes in order: [{op:'set'|'delete', c, i, d}]. Returns per-op results so one refusal
	 * does not undo the others.
	 */
	public static function batch( WP_REST_Request $req ) {
		$ops = $req->get_json_params();
		$ops = isset( $ops['ops'] ) && is_array( $ops['ops'] ) ? array_slice( $ops['ops'], 0, 200 ) : array();
		$uid = get_current_user_id();
		$res = array();
		foreach ( $ops as $op ) {
			$col = isset( $op['c'] ) ? (string) $op['c'] : '';
			$id  = isset( $op['i'] ) ? (string) $op['i'] : '';
			if ( ! WedPilot_Store::valid_col( $col ) || ! WedPilot_Store::valid_id( $id ) ) {
				$res[] = array( 'ok' => false, 'code' => 'invalid_argument', 'message' => 'Invalid record path.' );
				continue;
			}
			$old = WedPilot_Store::get( $col, $id );
			if ( isset( $op['op'] ) && 'delete' === $op['op'] ) {
				$new = null;
				$chk = WedPilot_Access::check_write( $col, $id, $old, $new );
				$r   = is_wp_error( $chk ) ? $chk : ( WedPilot_Store::delete( $col, $id, $uid ) ? true : new WP_Error( 'unavailable', 'Delete failed.' ) );
			} else {
				$new = isset( $op['d'] ) && is_array( $op['d'] ) ? $op['d'] : null;
				if ( null === $new ) {
					$res[] = array( 'ok' => false, 'code' => 'invalid_argument', 'message' => 'Missing data.' );
					continue;
				}
				$chk = WedPilot_Access::check_write( $col, $id, $old, $new );
				$r   = is_wp_error( $chk ) ? $chk : WedPilot_Store::put( $col, $id, $new, $uid );
			}
			$res[] = is_wp_error( $r ) ? array( 'ok' => false, 'code' => 403 === ( $r->get_error_data()['status'] ?? 0 ) ? 'invalid_argument' : 'unavailable', 'message' => $r->get_error_message() ) : array( 'ok' => true );
		}
		return rest_ensure_response( array( 'results' => $res ) );
	}

	/** WordPress users with WedPilot access, for linking team records (staff only). */
	public static function users( WP_REST_Request $req ) {
		if ( ! current_user_can( 'wedpilot_edit' ) ) {
			return rest_ensure_response( array() );
		}
		$ids  = $req->get_param( 'ids' );
		$args = array( 'number' => 20, 'fields' => array( 'ID', 'display_name' ), 'capability' => 'wedpilot_access' );
		if ( $ids ) {
			$args['include'] = array_map( 'intval', explode( ',', (string) $ids ) );
		} elseif ( $req->get_param( 'q' ) ) {
			$args['search']         = '*' . sanitize_text_field( $req->get_param( 'q' ) ) . '*';
			$args['search_columns'] = array( 'user_login', 'user_email', 'display_name' );
		}
		$out = array();
		foreach ( get_users( $args ) as $u ) {
			$out[] = array( 'id' => (string) $u->ID, 'name' => $u->display_name );
		}
		return rest_ensure_response( $out );
	}

	public static function upload( WP_REST_Request $req ) {
		if ( ! current_user_can( 'upload_files' ) ) {
			return new WP_Error( 'wedpilot_forbidden', 'Your account cannot upload files.', array( 'status' => 403 ) );
		}
		require_once ABSPATH . 'wp-admin/includes/file.php';
		require_once ABSPATH . 'wp-admin/includes/media.php';
		require_once ABSPATH . 'wp-admin/includes/image.php';
		if ( empty( $_FILES['file'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			return new WP_Error( 'wedpilot_nofile', 'No file received.', array( 'status' => 400 ) );
		}
		$att = media_handle_upload( 'file', 0 );
		if ( is_wp_error( $att ) ) {
			return new WP_Error( 'wedpilot_upload', $att->get_error_message(), array( 'status' => 400 ) );
		}
		update_post_meta( $att, '_wedpilot_upload', 1 );
		return rest_ensure_response(
			array(
				'id'          => (string) $att,
				'url'         => wp_get_attachment_url( $att ),
				'contentType' => get_post_mime_type( $att ),
				'sizeBytes'   => (int) filesize( get_attached_file( $att ) ),
			)
		);
	}

	public static function delete_upload( WP_REST_Request $req ) {
		$id = (int) $req['id'];
		if ( ! get_post_meta( $id, '_wedpilot_upload', true ) || ! ( current_user_can( 'wedpilot_edit' ) || (int) get_post_field( 'post_author', $id ) === get_current_user_id() ) ) {
			return new WP_Error( 'wedpilot_forbidden', 'You cannot delete this file.', array( 'status' => 403 ) );
		}
		wp_delete_attachment( $id, true );
		return rest_ensure_response( array( 'ok' => true ) );
	}
}
