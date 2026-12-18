<?php
/**
 * Serves the full-screen WedPilot app at /wedpilot/ and adds it to the WordPress admin menu.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class WedPilot_App {
	public static function init() {
		add_action( 'init', array( __CLASS__, 'add_rewrite' ) );
		add_filter( 'query_vars', array( __CLASS__, 'query_vars' ) );
		add_action( 'template_redirect', array( __CLASS__, 'maybe_render' ) );
		add_action( 'admin_menu', array( __CLASS__, 'admin_menu' ) );
		add_action( 'admin_bar_menu', array( __CLASS__, 'admin_bar' ), 80 );
		add_shortcode( 'wedpilot_link', array( __CLASS__, 'shortcode' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( WEDPILOT_FILE ), array( __CLASS__, 'action_links' ) );
	}

	public static function add_rewrite() {
		add_rewrite_rule( '^wedpilot/?$', 'index.php?wedpilot=1', 'top' );
	}

	public static function deactivate() {
		flush_rewrite_rules();
	}

	public static function query_vars( $vars ) {
		$vars[] = 'wedpilot';
		return $vars;
	}

	public static function url() {
		return get_option( 'permalink_structure' ) ? home_url( '/wedpilot/' ) : add_query_arg( 'wedpilot', '1', home_url( '/' ) );
	}

	public static function admin_menu() {
		add_menu_page( 'WedPilot', 'WedPilot', 'wedpilot_access', 'wedpilot', array( __CLASS__, 'admin_page' ), 'dashicons-heart', 3 );
	}

	public static function admin_page() {
		$url = esc_url( self::url() );
		echo '<div class="wrap"><h1>WedPilot</h1><p>WedPilot opens full screen so you have room to plan.</p><p><a class="button button-primary button-hero" href="' . $url . '">Open WedPilot</a></p>';
		echo '<h2>Giving people access</h2><ol>';
		echo '<li><b>Staff:</b> create a WordPress user with the <b>WedPilot Team</b> role (Administrators and Editors already have access).</li>';
		echo '<li><b>Couples:</b> create a user with the <b>WedPilot Client</b> role. They only ever see their own wedding’s client view.</li>';
		echo '<li>In WedPilot, open <b>Team &amp; roles</b>, add the person, pick their role and link their WordPress user. Then add them to a wedding under <b>Wedding → Team</b>.</li>';
		echo '</ol><p>Direct link to share with your team: <code>' . $url . '</code></p></div>';
		echo '<script>if(!location.search.includes("stay"))setTimeout(function(){location.href=' . wp_json_encode( self::url() ) . '},1500)</script>';
	}

	public static function admin_bar( $bar ) {
		if ( WedPilot_Access::can_open() ) {
			$bar->add_node( array( 'id' => 'wedpilot', 'title' => 'WedPilot', 'href' => self::url() ) );
		}
	}

	public static function action_links( $links ) {
		array_unshift( $links, '<a href="' . esc_url( self::url() ) . '">Open</a>' );
		return $links;
	}

	public static function shortcode( $atts ) {
		$a = shortcode_atts( array( 'text' => 'Open WedPilot' ), $atts );
		return '<a class="wp-block-button__link" href="' . esc_url( self::url() ) . '">' . esc_html( $a['text'] ) . '</a>';
	}

	public static function maybe_render() {
		if ( ! get_query_var( 'wedpilot' ) ) {
			return;
		}
		if ( ! is_user_logged_in() ) {
			auth_redirect();
		}
		if ( ! WedPilot_Access::can_open() ) {
			wp_die( esc_html__( 'Your account does not have access to WedPilot. Ask your administrator to give you the WedPilot Team or WedPilot Client role.', 'wedpilot' ), 'WedPilot', array( 'response' => 403 ) );
		}
		nocache_headers();
		header( 'Content-Type: text/html; charset=utf-8' );
		echo self::html(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		exit;
	}

	private static function html() {
		$base = WEDPILOT_URL . 'app/';
		$ver  = WEDPILOT_VERSION;
		$html = file_get_contents( WEDPILOT_DIR . 'app/index.html' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$html = preg_replace( '#(href|src)="((?:css|js)/[^"]+)"#', '$1="' . esc_url( $base ) . '$2?ver=' . $ver . '"', $html );
		$html = str_replace( '<div class="hdr-claude"><claude-people></claude-people><claude-share></claude-share></div>', '', $html );
		$user = wp_get_current_user();
		$cfg  = array(
			'rest'     => esc_url_raw( rest_url( WedPilot_REST::NS ) ),
			'nonce'    => wp_create_nonce( 'wp_rest' ),
			'user'     => array( 'id' => (string) $user->ID, 'name' => $user->display_name, 'email' => $user->user_email ),
			'isOwner'  => current_user_can( 'wedpilot_admin' ),
			'canEdit'  => current_user_can( 'wedpilot_edit' ),
			'upload'   => current_user_can( 'upload_files' ),
			'adminUrl' => admin_url(),
			'logout'   => wp_logout_url( home_url( '/' ) ),
		);
		$boot = '<script>window.WEDPILOT_WP=' . wp_json_encode( $cfg, JSON_HEX_TAG | JSON_HEX_AMP ) . ';</script>' .
			'<script src="' . esc_url( $base . 'js/wp-adapter.js?ver=' . $ver ) . '"></script>';
		return preg_replace( '#<script src="#', $boot . "\n" . '<script src="', $html, 1 );
	}
}
