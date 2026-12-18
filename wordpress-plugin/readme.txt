=== WedPilot – Wedding Planner Management ===
Requires at least: 6.0
Tested up to: 6.9
Requires PHP: 7.4
Stable tag: 1.0.0
License: GPLv2 or later

Wedding planning and project management for planners, running inside your WordPress site.

== Description ==

WedPilot gives a wedding planning company one workspace for every wedding: dashboard, weddings with
12-section workspaces, to-do lists (list, kanban, calendar, timeline), checklist templates, events and
functions, run sheets, vendors and bookings, budget and payments, guest lists with CSV/Excel import,
team roles, documents, notes, activity history, reports (PDF, Excel, CSV) and a client portal.

All data is stored in your WordPress database (table wp_wedpilot_docs). Files go to the Media Library.
People log in with their normal WordPress accounts.

== Installation ==

1. WP Admin → Plugins → Add New → Upload Plugin → choose wedpilot.zip → Install Now → Activate.
2. Click WedPilot in the admin menu (or open yoursite.com/wedpilot/).
3. Create your company workspace. Tick "Add sample weddings" if you want demo data to try things out.

== Giving people access ==

* Staff: create a WordPress user with the role "WedPilot Team". Administrators and Editors already have access.
* Couples: create a user with the role "WedPilot Client". They only see their own wedding's client portal.
* In WedPilot open Team & roles, add the person, choose their WedPilot role (Wedding Planner, Project
  Manager, Event Coordinator, Team Member, Client…) and link their WordPress user. Then add them to a
  wedding under Wedding → Team.

Every read and write is checked on the server: staff only receive the weddings they are assigned to
(unless their role sees all weddings), only finance roles receive bookings, payments and expenses, and
clients never receive internal notes, comments, guest lists, vendor prices or other weddings.

== Frequently Asked Questions ==

= The /wedpilot/ page shows "Not found" =
Go to Settings → Permalinks and click Save once. You can also always use yoursite.com/?wedpilot=1.

= Uploads fail =
Your hosting's maximum upload size applies (Media → Add New shows it). Ask your host to raise it if needed.

= Is my data removed if I deactivate or delete the plugin? =
No. The wp_wedpilot_docs table stays, so reactivating brings everything back.

== Changelog ==

= 1.0.0 =
* First release.
