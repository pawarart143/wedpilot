<?php
/**
 * Plugin Name:       WedPilot – Wedding Planner Management
 * Description:       Complete wedding planning and project management for planners: weddings, tasks, events, run sheets, vendors, budgets, guests, documents and a client portal.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            WedPilot
 * License:           GPL-2.0-or-later
 * Text Domain:       wedpilot
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'WEDPILOT_VERSION', '1.0.0' );
define( 'WEDPILOT_FILE', __FILE__ );
define( 'WEDPILOT_DIR', plugin_dir_path( __FILE__ ) );
define( 'WEDPILOT_URL', plugin_dir_url( __FILE__ ) );

require_once WEDPILOT_DIR . 'includes/class-wedpilot-store.php';
require_once WEDPILOT_DIR . 'includes/class-wedpilot-access.php';
require_once WEDPILOT_DIR . 'includes/class-wedpilot-rest.php';
require_once WEDPILOT_DIR . 'includes/class-wedpilot-app.php';

register_activation_hook( __FILE__, array( 'WedPilot_Store', 'activate' ) );
register_deactivation_hook( __FILE__, array( 'WedPilot_App', 'deactivate' ) );

add_action( 'plugins_loaded', array( 'WedPilot_Store', 'maybe_upgrade' ) );
add_action( 'rest_api_init', array( 'WedPilot_REST', 'register' ) );
WedPilot_App::init();
