<?php
/**
 * Document store: one row per record, JSON body, millisecond change stamps for incremental sync.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class WedPilot_Store {
	const DB_VERSION = '1';

	/** Collections the app may use. */
	const COLLECTIONS = array( 'settings', 'weddings', 'tasks', 'events', 'timeline', 'vendors', 'bookings', 'payments', 'expenses', 'guests', 'team', 'documents', 'notes', 'templates', 'activity', 'approvals', 'messages', 'ustate' );

	const MAX_DOC_BYTES = 262144;

	public static function table() {
		global $wpdb;
		return $wpdb->prefix . 'wedpilot_docs';
	}

	public static function activate() {
		self::create_table();
		WedPilot_Access::add_roles();
		WedPilot_App::add_rewrite();
		flush_rewrite_rules();
	}

	public static function maybe_upgrade() {
		if ( get_option( 'wedpilot_db_version' ) !== self::DB_VERSION ) {
			self::create_table();
			WedPilot_Access::add_roles();
		}
	}

	private static function create_table() {
		global $wpdb;
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$table   = self::table();
		$charset = $wpdb->get_charset_collate();
		dbDelta(
			"CREATE TABLE {$table} (
			col varchar(32) NOT NULL,
			id varchar(64) NOT NULL,
			data longtext NULL,
			wedding_id varchar(64) NULL,
			deleted tinyint(1) NOT NULL DEFAULT 0,
			updated_at bigint(20) NOT NULL,
			updated_by bigint(20) unsigned NULL,
			PRIMARY KEY  (col,id),
			KEY updated_at (updated_at),
			KEY wedding_id (wedding_id)
			) {$charset};"
		);
		update_option( 'wedpilot_db_version', self::DB_VERSION );
	}

	public static function now_ms() {
		return (int) floor( microtime( true ) * 1000 );
	}

	public static function valid_col( $col ) {
		return in_array( $col, self::COLLECTIONS, true );
	}

	public static function valid_id( $id ) {
		return is_string( $id ) && (bool) preg_match( '/^[A-Za-z0-9_.:@+~-]{1,64}$/', $id );
	}

	/** @return array|null decoded body, or null when missing/deleted */
	public static function get( $col, $id ) {
		global $wpdb;
		$row = $wpdb->get_row( $wpdb->prepare( 'SELECT data, deleted FROM ' . self::table() . ' WHERE col = %s AND id = %s', $col, $id ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		if ( ! $row || (int) $row->deleted ) {
			return null;
		}
		$d = json_decode( $row->data, true );
		return is_array( $d ) ? $d : null;
	}

	/** All live documents of one collection, keyed by id. */
	public static function all( $col ) {
		global $wpdb;
		$rows = $wpdb->get_results( $wpdb->prepare( 'SELECT id, data FROM ' . self::table() . ' WHERE col = %s AND deleted = 0', $col ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		$out  = array();
		foreach ( $rows as $r ) {
			$d = json_decode( $r->data, true );
			if ( is_array( $d ) ) {
				$out[ $r->id ] = $d;
			}
		}
		return $out;
	}

	public static function put( $col, $id, array $data, $user_id ) {
		global $wpdb;
		$json = wp_json_encode( $data );
		if ( false === $json || strlen( $json ) > self::MAX_DOC_BYTES ) {
			return new WP_Error( 'wedpilot_too_large', 'This record is too large to save.', array( 'status' => 400 ) );
		}
		$wedding = 'weddings' === $col ? $id : ( isset( $data['weddingId'] ) && is_string( $data['weddingId'] ) ? substr( $data['weddingId'], 0, 64 ) : null );
		$ok      = $wpdb->replace(
			self::table(),
			array( 'col' => $col, 'id' => $id, 'data' => $json, 'wedding_id' => $wedding, 'deleted' => 0, 'updated_at' => self::stamp(), 'updated_by' => $user_id ),
			array( '%s', '%s', '%s', '%s', '%d', '%d', '%d' )
		);
		return false === $ok ? new WP_Error( 'wedpilot_db', 'The database rejected the save.', array( 'status' => 500 ) ) : true;
	}

	public static function delete( $col, $id, $user_id ) {
		global $wpdb;
		return false !== $wpdb->update(
			self::table(),
			array( 'data' => null, 'deleted' => 1, 'updated_at' => self::stamp(), 'updated_by' => $user_id ),
			array( 'col' => $col, 'id' => $id ),
			array( '%s', '%d', '%d', '%d' ),
			array( '%s', '%s' )
		);
	}

	/** Rows changed since a stamp (inclusive overlap is fine: the client applies them idempotently). */
	public static function changes_since( $since ) {
		global $wpdb;
		if ( $since <= 0 ) {
			return $wpdb->get_results( 'SELECT col, id, data, deleted, updated_at FROM ' . self::table() . ' WHERE deleted = 0' ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
		}
		return $wpdb->get_results( $wpdb->prepare( 'SELECT col, id, data, deleted, updated_at FROM ' . self::table() . ' WHERE updated_at >= %d', $since - 2000 ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
	}

	/** Strictly increasing stamp so no two writes share one. */
	private static function stamp() {
		$now  = self::now_ms();
		$last = (int) get_option( 'wedpilot_last_stamp', 0 );
		$s    = max( $now, $last + 1 );
		update_option( 'wedpilot_last_stamp', $s, false );
		return $s;
	}

	/** Remove tombstones older than 30 days (clients that were away longer do a full resync). */
	public static function purge_tombstones() {
		global $wpdb;
		$wpdb->query( $wpdb->prepare( 'DELETE FROM ' . self::table() . ' WHERE deleted = 1 AND updated_at < %d', self::now_ms() - 30 * DAY_IN_SECONDS * 1000 ) ); // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
	}
}
