<?php
/**
 * Who may see and change what. Enforced on the server for every read and write.
 *
 * WordPress capabilities decide who gets in:
 *   wedpilot_access  open WedPilot at all
 *   wedpilot_edit    staff: work inside the planning workspace
 *   wedpilot_admin   manage organization settings (administrators)
 * Inside WedPilot, the person's Team record (linked to their WordPress user) sets their app role,
 * which limits weddings and finance data further.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class WedPilot_Access {
	const ALL_WEDDINGS = array( 'Super Admin', 'Business Admin', 'Wedding Planner' );
	const FINANCE      = array( 'Super Admin', 'Business Admin', 'Wedding Planner', 'Project Manager' );
	const FINANCE_COLS = array( 'bookings', 'payments', 'expenses' );
	const CLIENT_READ  = array( 'settings', 'weddings', 'events', 'timeline', 'tasks', 'notes', 'documents', 'approvals', 'messages', 'team', 'ustate' );

	public static function add_roles() {
		add_role( 'wedpilot_team', 'WedPilot Team', array( 'read' => true, 'upload_files' => true, 'wedpilot_access' => true, 'wedpilot_edit' => true ) );
		add_role( 'wedpilot_client', 'WedPilot Client', array( 'read' => true, 'upload_files' => true, 'wedpilot_access' => true ) );
		foreach ( array( 'administrator' ) as $r ) {
			$role = get_role( $r );
			if ( $role ) {
				$role->add_cap( 'wedpilot_access' );
				$role->add_cap( 'wedpilot_edit' );
				$role->add_cap( 'wedpilot_admin' );
			}
		}
		$editor = get_role( 'editor' );
		if ( $editor ) {
			$editor->add_cap( 'wedpilot_access' );
			$editor->add_cap( 'wedpilot_edit' );
		}
	}

	public static function can_open() {
		return is_user_logged_in() && current_user_can( 'wedpilot_access' );
	}

	/** Context for the current user, computed once per request. */
	public static function ctx() {
		static $ctx = null;
		if ( null !== $ctx ) {
			return $ctx;
		}
		$uid    = get_current_user_id();
		$staff  = current_user_can( 'wedpilot_edit' );
		$admin  = current_user_can( 'wedpilot_admin' );
		$member = null;
		foreach ( WedPilot_Store::all( 'team' ) as $id => $m ) {
			if ( isset( $m['userId'] ) && (string) $m['userId'] === (string) $uid && ( ! isset( $m['active'] ) || false !== $m['active'] ) ) {
				$member       = $m;
				$member['id'] = $id;
				break;
			}
		}
		if ( $member && ! empty( $member['role'] ) ) {
			$role = $member['role'];
		} elseif ( $admin ) {
			$role = 'Super Admin';
		} elseif ( $staff ) {
			$role = 'Team Member';
		} else {
			$role = 'Client';
		}
		// A WordPress client account can never act as staff, whatever its team record says.
		if ( ! $staff && ! in_array( $role, array( 'Client', 'Vendor' ), true ) ) {
			$role = 'Client';
		}
		$client   = in_array( $role, array( 'Client', 'Vendor' ), true );
		$weddings = null; // null = all
		if ( $client || ! in_array( $role, self::ALL_WEDDINGS, true ) ) {
			$weddings = array();
			if ( $member ) {
				foreach ( WedPilot_Store::all( 'weddings' ) as $wid => $w ) {
					if ( ! empty( $w['memberIds'] ) && is_array( $w['memberIds'] ) && in_array( $member['id'], $w['memberIds'], true ) ) {
						$weddings[ $wid ] = true;
					}
				}
			}
		}
		$ctx = array(
			'uid'      => (string) $uid,
			'staff'    => $staff && ! $client,
			'admin'    => $admin,
			'client'   => $client,
			'role'     => $role,
			'member'   => $member ? $member['id'] : null,
			'weddings' => $weddings,
			'finance'  => in_array( $role, self::FINANCE, true ),
		);
		return $ctx;
	}

	private static function wedding_ok( $ctx, $wid ) {
		return null === $ctx['weddings'] || ( is_string( $wid ) && isset( $ctx['weddings'][ $wid ] ) );
	}

	/**
	 * Can the current user read this document? Returns the document to send (possibly trimmed) or null.
	 */
	public static function visible( $col, $id, array $d ) {
		$ctx = self::ctx();
		if ( 'ustate' === $col ) {
			return $id === $ctx['uid'] ? $d : null;
		}
		if ( 'settings' === $col ) {
			return $d;
		}
		$wid = 'weddings' === $col ? $id : ( isset( $d['weddingId'] ) ? $d['weddingId'] : null );

		if ( $ctx['client'] ) {
			if ( ! in_array( $col, self::CLIENT_READ, true ) ) {
				return null;
			}
			if ( 'team' === $col ) {
				return $id === $ctx['member'] ? $d : null;
			}
			if ( ! self::wedding_ok( $ctx, $wid ) ) {
				return null;
			}
			switch ( $col ) {
				case 'tasks':
					if ( empty( $d['clientVisible'] ) ) {
						return null;
					}
					unset( $d['comments'], $d['attachments'], $d['assignees'] );
					return $d;
				case 'notes':
					return empty( $d['internal'] ) ? $d : null;
				case 'documents':
					return empty( $d['shared'] ) ? null : $d;
				case 'weddings':
					$portal = isset( $d['portal'] ) && is_array( $d['portal'] ) ? $d['portal'] : array();
					unset( $d['catBudgets'], $d['instructions'], $d['familyContacts'] );
					if ( empty( $portal['showBudget'] ) ) {
						unset( $d['budget'] );
					}
					// Clients never receive vendor bookings or payments, so the portal gets ready-made totals instead.
					$sum                = self::portal_summary( $id, ! empty( $portal['showBudget'] ), ! empty( $portal['showVendors'] ) );
					$d['portalSummary'] = $sum['summary'];
					$d['portalVendors'] = $sum['vendors'];
					return $d;
			}
			return $d;
		}

		// Staff
		if ( in_array( $col, self::FINANCE_COLS, true ) && ! $ctx['finance'] ) {
			return null;
		}
		if ( 'weddings' === $col ) {
			return self::wedding_ok( $ctx, $wid ) ? $d : null;
		}
		if ( in_array( $col, array( 'tasks', 'events', 'timeline', 'guests', 'documents', 'notes', 'approvals', 'messages', 'bookings', 'payments', 'expenses', 'activity' ), true ) ) {
			// Records that belong to no wedding (general tasks, company notes) are visible to all staff.
			return ( empty( $wid ) || self::wedding_ok( $ctx, $wid ) ) ? $d : null;
		}
		return $d; // team, vendors, templates
	}

	/** Budget totals and booked vendor names for one wedding, as the client portal shows them. */
	public static function portal_summary( $wid, $budget, $vendors ) {
		static $data = null;
		if ( null === $data ) {
			$data = array(
				'bookings' => WedPilot_Store::all( 'bookings' ),
				'payments' => WedPilot_Store::all( 'payments' ),
				'expenses' => WedPilot_Store::all( 'expenses' ),
				'vendors'  => WedPilot_Store::all( 'vendors' ),
			);
		}
		$num    = function ( $v ) {
			return is_numeric( $v ) ? (float) $v : 0.0;
		};
		$actual = 0.0;
		$paid   = 0.0;
		$names  = array();
		foreach ( $data['bookings'] as $bid => $b ) {
			if ( ( isset( $b['weddingId'] ) ? $b['weddingId'] : null ) !== $wid || ( isset( $b['status'] ) && 'Cancelled' === $b['status'] ) ) {
				continue;
			}
			$actual += $num( isset( $b['amount'] ) ? $b['amount'] : 0 );
			$paid   += $num( isset( $b['advance'] ) ? $b['advance'] : 0 );
			foreach ( $data['payments'] as $p ) {
				if ( isset( $p['bookingId'] ) && $p['bookingId'] === $bid ) {
					$paid += $num( isset( $p['amount'] ) ? $p['amount'] : 0 );
				}
			}
			$vid = isset( $b['vendorId'] ) ? $b['vendorId'] : '';
			if ( $vendors && isset( $data['vendors'][ $vid ] ) ) {
				$v             = $data['vendors'][ $vid ];
				$names[ $vid ] = array( 'name' => isset( $v['name'] ) ? (string) $v['name'] : '', 'category' => isset( $v['category'] ) ? (string) $v['category'] : '' );
			}
		}
		foreach ( $data['expenses'] as $e ) {
			if ( isset( $e['weddingId'] ) && $e['weddingId'] === $wid ) {
				$actual += $num( isset( $e['actual'] ) ? $e['actual'] : 0 );
				$paid   += $num( isset( $e['paid'] ) ? $e['paid'] : 0 );
			}
		}
		return array(
			'summary' => $budget ? array( 'actual' => $actual, 'paid' => $paid ) : null,
			'vendors' => $vendors ? array_values( $names ) : array(),
		);
	}

	/**
	 * May the current user write (or delete when $new is null) this document?
	 * Returns true, or a WP_Error. May also return a sanitized $new through the reference.
	 */
	public static function check_write( $col, $id, $old, &$new ) {
		$ctx  = self::ctx();
		$deny = new WP_Error( 'wedpilot_forbidden', 'You do not have permission to change this.', array( 'status' => 403 ) );
		if ( 'ustate' === $col ) {
			return $id === $ctx['uid'] ? true : $deny;
		}
		if ( $ctx['client'] ) {
			$wid = $new && isset( $new['weddingId'] ) ? $new['weddingId'] : ( $old && isset( $old['weddingId'] ) ? $old['weddingId'] : null );
			if ( ! self::wedding_ok( $ctx, $wid ) || null === $new ) {
				return $deny;
			}
			if ( 'messages' === $col && null === $old ) {
				$new = array(
					'weddingId'  => $wid,
					'text'       => isset( $new['text'] ) ? substr( (string) $new['text'], 0, 4000 ) : '',
					'kind'       => isset( $new['kind'] ) ? substr( (string) $new['kind'], 0, 40 ) : 'Comment',
					'file'       => isset( $new['file'] ) && is_array( $new['file'] ) ? $new['file'] : null,
					'fromClient' => true,
					'createdAt'  => isset( $new['createdAt'] ) ? (int) $new['createdAt'] : WedPilot_Store::now_ms(),
					'createdBy'  => $ctx['uid'],
				);
				return true;
			}
			if ( 'approvals' === $col && $old && 'Pending' === ( isset( $old['status'] ) ? $old['status'] : '' ) ) {
				$status = isset( $new['status'] ) ? $new['status'] : '';
				if ( ! in_array( $status, array( 'Approved', 'Rejected' ), true ) ) {
					return $deny;
				}
				$new = array_merge( $old, array( 'status' => $status, 'response' => isset( $new['response'] ) ? substr( (string) $new['response'], 0, 2000 ) : '', 'respondedAt' => WedPilot_Store::now_ms(), 'respondedBy' => $ctx['uid'] ) );
				return true;
			}
			return $deny;
		}
		if ( ! $ctx['staff'] ) {
			return $deny;
		}
		if ( 'settings' === $col && ! in_array( $ctx['role'], array( 'Super Admin', 'Business Admin' ), true ) ) {
			// Anyone on staff may create the organization the very first time.
			return ( null === $old && empty( WedPilot_Store::all( 'settings' ) ) ) ? true : $deny;
		}
		if ( 'team' === $col && ! in_array( $ctx['role'], array( 'Super Admin', 'Business Admin' ), true ) ) {
			return ( null === $old && empty( WedPilot_Store::all( 'team' ) ) ) ? true : $deny;
		}
		if ( in_array( $col, self::FINANCE_COLS, true ) && ! $ctx['finance'] ) {
			return $deny;
		}
		if ( 'weddings' === $col ) {
			if ( null === $old && ! in_array( $ctx['role'], self::ALL_WEDDINGS, true ) ) {
				return $deny;
			}
			if ( null === $new && ! in_array( $ctx['role'], self::ALL_WEDDINGS, true ) ) {
				return $deny;
			}
			return ( null === $old || self::wedding_ok( $ctx, $id ) ) ? true : $deny;
		}
		foreach ( array( $old, $new ) as $doc ) {
			if ( $doc && isset( $doc['weddingId'] ) && $doc['weddingId'] && ! self::wedding_ok( $ctx, $doc['weddingId'] ) ) {
				return $deny;
			}
		}
		return true;
	}
}
