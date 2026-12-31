---
title: BetterGI Configuration Guide
description: Genshin Impact - BetterGI specialization configuration guide
date: 2026-12-31
---

# BetterGI Configuration Guide

## Desktop session

**Supported.** Use an administrator channel account for Local multi-user RDP.

See the [Desktop Session compatibility table](/en/docs/script-guide/#desktop-session) for the applicable build and queue requirements.

Desktop Sessions are an AUTO-MAS **execution-session** capability: choose where a queue item runs through its execution session. When running BetterGI in Desktop Sessions or Local multi-user RDP, leave the game controller at its default **PC - foreground**. The game controller is a separate feature: it now also offers only **PC - foreground**; the old **PC - Cloud Genshin** and **PC - desktop clone** placeholders have been retired, and legacy configurations fall back to foreground automatically.

## Understanding how the specialization works now

**BetterGI (BGI)** is a third-party tool for Genshin Impact. It handles the actual execution, including recognizing the game screen, automated combat, and map tracking. AUTO-MAS's BetterGI specialization plugin manages accounts, switches configurations, arranges tasks, saves results, and sends notifications.

Unlike earlier versions, the specialization is no longer just a handful of extra switches layered onto BetterGI's native interface: **under the Shared configuration and Independent configuration sources, AUTO-MAS manages the complete task configuration.** In most cases, you only need to edit in AUTO-MAS and do not need to create a OneDragon configuration in BetterGI first. Only when you explicitly choose Native does the account directly use the configuration saved by BetterGI itself.

Compared with the previous version, tasks are no longer placed in one freely mixed queue. They are split into three flows with a fixed order: **Activity flow → Daily flow → Free flow**. The Daily flow also has its own fixed internal order: only the combat instances inside **Stamina** can be freely reordered. Config groups, JavaScript, recordings, and map tracking that are not default tasks go into the Free flow and run after Daily.

> **Document scope:** This guide covers adapter `main` as of 2026-12-31 (the released `2.0.5.261230` plus the follow-up failure-replay correction) with AUTO-MAS v5.10.0-beta.5. The plugin still supports the 5.10 series from v5.10.0-beta.4 onward.

### Current rollout status of the three flows

The Flow settings area still carries the static notice **Three flows are being rolled out in stages**. Its sentence saying reports, drop statistics, and route statistics use the legacy compatibility display no longer applies to `2.0.5.261230` and later; the report and notification behavior below is authoritative. Here is what each part actually does today:

- **Daily flow and Free flow are already wired to the new three-flow runner.** Daily runs its stamina group and daily rewards inside one native BetterGI container; Free runs separately after Daily.
- **The Activity flow has its entry and task settings only; it does not execute yet.** Neither the host's read-only activity schedule nor BetterGI's strict native "activity bonus only" executor is available. Whether the flow and its tasks are on or off, a run records only a skip for Activity. It does not launch BetterGI, spend resin, or fall back to ordinary ley line blossom, domain, or Stygian Onslaught tasks.
- **Three-flow reports, notifications, and history snapshots are now wired in.** Summaries, full text, plugin-generated HTML, account titles, and node details all project the same structured report grouped as Activity → Daily → Free; drops and open-world routes are attributed to flows, and incomplete recognition is no longer presented as a complete loot total.
- **The three flows require AUTO-MAS itself to run as administrator.** Without elevation, the run stops with an error before BetterGI is launched. See below.

## Installation and quick start

1. Download and extract BetterGI from the [official BetterGI repository](https://github.com/babalae/better-genshin-impact). A path without Chinese characters is recommended. Open BetterGI once first to complete basic setup such as signing in and setting the game path.
2. Install and enable the **BetterGI** specialization in the AUTO-MAS **Plugin Center**. The current three-flow build is adapter `2.0.5.261230` (the latest Plugin Center release at the time of writing). It depends on `auto-mas-core>=5.10.0b4,<5.11`, corresponding to AUTO-MAS v5.10.0-beta.4 and later 5.10 releases; this guide uses v5.10.0-beta.5.
3. Create a BetterGI instance, select the installation folder containing `BetterGI.exe`, and configure program updates, game options, and run options as needed.
4. Add an account, enter the game account, server, and game client path, choose a configuration source, then open the account page's **Flow settings** and review the Daily flow and, if needed, the Free flow.
5. Add the account to the scheduling queue, and start AUTO-MAS **as administrator** before running tasks.

> **Upgrading from an older version:** AUTO-MAS recognizes legacy built-in BetterGI instances during an upgrade and keeps their existing accounts, legacy queue data, and configuration folders, so you do not need to recreate them. **The first time you open the account page's Flow settings after upgrading**, the specialization automatically migrates the old single queue into three flows and saves it. Only after that save does the account run under the three-flow runner. The migration replaces the old cross-category mixed order with the fixed "Daily → Free" order; see [How the legacy single queue is migrated](#how-the-legacy-single-queue-is-migrated). After upgrading, it is still a good idea to review the configuration source, daily order, team configuration, and notification options once.

## Instance settings

Instance settings are the runtime environment and update policy shared by all accounts under the same installation folder. They are not the OneDragon content of any one account.

| Setting                               | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Instance name**                     | Used to distinguish multiple instances of the same script type in AUTO-MAS.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **BetterGI installation folder**      | Must be the folder containing `BetterGI.exe`; this is checked on save. If no folder is configured, the account page prompts you to choose one first.                                                                                                                                                                                                                                                                                                                                                                  |
| **BetterGI program updates**          | Off by default. When enabled, MAS checks for, downloads, verifies, and installs official BetterGI updates through the official installer before each automatic proxy run; ordinary failures keep the current installation. You can choose the Stable or Beta channel; Beta corresponds to BetterGI's upstream alpha builds. When enabled, you can enter a MirrorChyan CDK. Leave it empty to use the global CDK first, or GitHub if none is set.                                                                      |
| **Game controller**                   | Only **PC - foreground** remains. Legacy **PC - Cloud Genshin** and **PC - desktop clone** values fall back to foreground automatically. This is the game-control mode only, not AUTO-MAS's Desktop Sessions or Local multi-user RDP execution sessions; see Desktop session above.                                                                                                                                                                                                                                   |
| **Close the game after tasks finish** | On by default. Closes the Genshin client after the whole account run finishes; the Daily and Free flows do not close or restart the game between them. In a sequential multi-account run, the next account starts only after the previous one is cleaned up. A failure to close the game displays a notice but does not erase already saved task results.                                                                                                                                                             |
| **Manage game updates**               | Off by default. When enabled, before each account starts its tasks MAS attempts to apply official incremental updates and updates installed voice packs together. Only the official (CN) and global clients are supported, not the Bilibili client. When no delta package is available or the channel cannot be identified, MAS keeps the old client or hands over to the official launcher rather than forcing a full update. If an update is confirmed necessary but fails, that account's current task is aborted. |

### How accounts switch and run

The **account switching method** is an instance-level setting:

- **MAS (direct control)** is the default for new instances. MAS launches the game client itself and operates the login screen with OCR, mouse, and keyboard input. It supports only official (CN) and Bilibili clients on Windows and is calibrated for 16:9; other aspect ratios may not work. For the official (CN) server, entering a password uses account-and-password login; leaving the password empty matches the phone number or email in saved login entries, which requires a previous login, and third-party login accounts usually have to provide a password. For the Bilibili server, enter the Bilibili username or nickname to match an existing login entry; this does not use typed account credentials.
- **BGI (BetterGI script)** delegates switching to BetterGI's account-switching script. International servers must use this method. It uses the **Account UID**: if the UID detected before switching already matches, no switch is performed. For the official (CN) server, a password uses account-and-password recognition; leaving it empty uses the dropdown list. The Bilibili server uses its own dedicated matching method.

Leaving **Account** empty on the account page means no account switch is performed and the subsequent tasks continue directly. Once an account is filled in, a failed or timed-out switch aborts that account's remaining tasks for the run rather than continuing with an unconfirmed account. Existing instances created before the upgrade that never saved a switching method keep the old BGI behavior; only new instances default to MAS.

### Run limits

| Setting                         | Default     | What it actually means                                                                                                                                                                                                          |
| ------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Total per-account run limit** | 120 minutes | The overall limit for the whole account run, including launch, waiting, account switching, all flows, and cleanup. Continuous log output does not extend it. Supports 1–9999 minutes.                                           |
| **Runs per day**                | 0           | Counted per account, not once for the whole instance per day. The default 0 means unlimited; once the limit is reached, that account is skipped for the rest of the day.                                                        |
| **Retry limit**                 | 3           | Used only by the legacy single-queue runner that has not been migrated. The three flows do not use this value: in each dispatch, each flow launches BetterGI normally at most once and does not retry automatically on failure. |
| **Run timeout**                 | 10 minutes  | An idle timeout based on how long the log has produced no new output, not total run time. New log output restarts the timer.                                                                                                    |

**With the three flows, AUTO-MAS itself must run as administrator.** The three-flow runner checks permissions before launching any process. If AUTO-MAS is not elevated, the account stops with an error and never launches BetterGI. The BetterGI child process always inherits AUTO-MAS's permissions, and there is no separate elevation switch for BetterGI: right-click AUTO-MAS and choose Run as administrator when administrator rights are needed.

If the Toolbox provides the **OBS Failure Replay** service, an instance-level toggle with the same name appears under Run configuration. It is off by default and requires OBS Failure Replay to be configured and enabled in the Toolbox first. When enabled, if the account run ultimately has a failure, partial completion, or failed steps/warnings requiring attention (including cases where BGI prints a successful finish but the plugin detects failed or warned steps), and BetterGI was actually launched during this run and the run was not manually cancelled, the final cleanup attempts to save one replay. At most one replay is kept per account run and it is attached to the last abnormal history record; a later successful flow neither steals the attachment nor makes it attach to a successful record. It is not saved when the whole run completes with no warnings, when manually cancelled, or when OBS conditions are not met. An unavailable replay does not affect task results.

## Account settings and configuration sources

### Basic information and game client

- **Account / Password:** Enter the game account and password used by BetterGI for automatic login. The password is stored locally and used for login and account switching.
- **Account UID:** Optional. It is used only by the BGI account switching method to skip switching when the detected UID matches; MAS direct control does not use the UID.
- **Game server:** Choose official (CN), Bilibili, Asia, Europe, America, or TW-HK-MO; the default is official (CN). It must match the client channel: official (CN) server with the official (CN) client, Bilibili server with the Bilibili client, and the four international servers with the global client. The page displays the detected client channel and warns on a mismatch; an account that actually needs switching is blocked before the run starts.
- **Game client:** This is a per-account override. You can type a path, choose an executable, or click **Follow global**. When empty, the account follows the game path configured by BetterGI itself; when filled, only that account uses it. This suits an instance mixing official (CN) and global accounts and does not modify BetterGI's global game path.

**Check for updates** on the account page is a manual update entry point, independent of the instance's **Manage game updates** toggle. It applies the official incremental patches and updates installed voice packs for the client used by the current account. The game must be closed during the update, and a large download may be required. Only official (CN) and global clients are supported; the button is disabled for Bilibili clients, which should use the official launcher. If progress makes no change for a long time, the update stops automatically; you can also stop it manually in the window. For automatic updates, turn on the instance's **Manage game updates**.

### Three configuration sources

Each account chooses one source in Basic information. They are not three buttons for the same data: they are three sets of data with different ownership.

| Source                        | Maintained by                                                              | Best for                                                                                                                                         | Where the data lives                                                                           |
| ----------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| **Shared configuration**      | One copy maintained jointly by all Shared accounts under the same instance | Multiple accounts that usually run the same tasks and should all change when you edit once                                                       | Task fields in the instance's shared section; copies in `data/{script ID}/Default/`            |
| **Independent configuration** | One copy per account; the default source                                   | Most single-account setups, or accounts with different tasks                                                                                     | Task fields in the account's own configuration; copies in `data/{script ID}/{user ID}/`        |
| **Native**                    | BetterGI itself                                                            | An existing, already-maintained OneDragon configuration, with MAS responsible only for scheduling, account switching, and other surrounding work | Original configuration files in the BetterGI installation folder; does not use MAS task copies |

The first two are collectively called **MAS-managed configurations**. They share the three-flow settings, team, and advanced strategy editors inside MAS. Native hides those editors and keeps only the native OneDragon name selector and the **Configure BetterGI** button; it does not use the three flows either. Native has no MAS task configuration that can be copied, and MAS does not automatically write task content back into a native configuration.

#### What Shared configuration shares

- **Shared:** the master switches, stamina-combat order and row switches, resin and daily reward switches, activity task settings, all task settings, team table, advanced strategies, combat defaults used for temporary overrides, the plan, custom config group copies, and account-level task copies for Domains and Stygian Onslaught (such as the Training Plan and purchased items). Shared accounts use the same configuration copies.
- **Still per account:** the game account and password, UID, server, per-account client path, notification options, run status and history, and the cumulative successful reward-claim count for world boss hunting. A's count is never charged to B.
- A shared account shows at the top how many accounts currently use the shared configuration. Edits here affect **all** shared accounts. If one account needs to differ, switch it to Independent configuration or Native.

#### Where Independent/Shared configuration is actually written

The first time an account uses Independent configuration, MAS creates its copy from **its own built-in template** and does not read a same-named `默认配置` (Default Configuration) in BetterGI as the template. Shared configuration is seeded from the account that first initializes the shared side. Your existing configuration in BetterGI's native interface is preserved, but MAS does not use it as the data source for managed tasks.

At run time, MAS temporarily materializes the effective configuration into a dedicated BetterGI slot and cleans it up afterwards. Shared mode displays that slot as `MAS共享配置` ("MAS Shared Configuration"), but the underlying physical filename may still be `MAS独立配置.json`. This is an internal name; you do not need to create or edit it by hand. Always edit tasks in AUTO-MAS. Force-killing the process or a power loss may leave temporary slots or global overrides behind, so do not manually interfere with these files before a normal finish.

Under the three flows, Daily and Free each materialize their own runtime files and, when the flow ends (successfully, with a failure, or cancelled), restore the slot, temporary config groups, and global AutoFight fields they wrote according to a receipt. The configuration you save in AUTO-MAS is a read-only source; run results are never written back into it.

> **Scope of isolation:** Shared and Independent isolate the configurations stored by MAS. Multiple accounts still share one BetterGI installation and its global configuration, which MAS temporarily applies before execution and restores afterwards. Therefore, do not run multiple accounts or another BetterGI task against the same installation at once in the regular main session. To run across Windows sessions, use AUTO-MAS's Desktop Sessions or Local multi-user RDP execution sessions and follow the support conditions above. Do not manually edit BetterGI's global settings during a run either; terminating the process forcibly does not guarantee that temporary changes have been restored.

#### What happens when you switch to another source

- **Switch to Shared configuration:** if the shared side has never been initialized, it is created from the current account's task configuration. Once the shared side has been initialized, another account switching to it simply joins that shared configuration and does not merge its own independent content into it.
- **Switch back to Independent configuration:** you return to the independent content previously kept for this account. New edits made while using Shared are not brought back automatically; missing copy files may be filled in from the shared side.
- Flow switches and orders are task fields too, read from and saved to the current source in the same way. **Switching the source only decides which copy to use next.** To push the complete current copy to the other side, use the explicit copy button below.

### Add to shared configuration / Add to independent configuration

The direction of the button at the top of the account page depends on the current source:

- When the account uses Independent configuration, it shows **Add to shared configuration**. This copies the account's current task configuration, including flow switches, order, and task parameters, to the instance's shared side; every shared account will then run with that copy.
- When the account uses Shared configuration, it shows **Add to independent configuration**. This copies the shared task configuration to the current account's independent side. The account remains on the Shared source after copying; you must switch back to **Independent configuration** manually to use it.
- Native does not have this button.

The copy overwrites same-named task fields and same-named copy files on the target side but keeps files that exist only on the target; the source side is not deleted. Account-private data is not migrated with the copy, and the independent side's cumulative boss reward-claim count is preserved. Before overwriting, a restore backup is saved for the side being overwritten and can be found under **Config restore**. Because the operation may affect every shared account, the page asks for confirmation first.

### Config restore and backups

**Config restore**, to the right of the **Task configuration** heading on the account page, lets you view backups and restore them manually. **It does not roll back automatically when a task fails**; the snapshot taken before an automatic run is there for recovery, not automatic undo. Flow switches, order, and task parameters are MAS task fields and are backed up and restored with the corresponding source.

| Backup scope                              | Who is affected by restoring it                                                                                                                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A MAS backup of Shared configuration      | Every account using Shared configuration. The preview states this explicitly.                                                                                                                                    |
| A MAS backup of Independent configuration | Only the current account.                                                                                                                                                                                        |
| A BetterGI native backup                  | This BetterGI installation. It contains the global `User/config.json` and native OneDragon files; restoring writes to the real installation folder and may affect other users or instances of that installation. |

When a source-tagged MAS backup is restored across sources, the account is switched back to the Shared or Independent source recorded in the backup before its fields and copies are restored; an account currently on Native likewise leaves Native. Older backups without a source tag do not switch the source automatically. Native backups should not be treated as private copies of a single MAS account.

## Task configuration

This section applies to Shared configuration and Independent configuration.

### Page layout and top quick settings

From top to bottom, the account page contains: Basic information (including Game client and Configuration source) → Task configuration (quick items at the top, **Flow settings** below) → Team configuration → Script hooks → Notifications. **Configure BetterGI** appears only in Native mode.

At the top of Task configuration:

- **OneDragon name:** a read-only label under MAS-managed modes, displaying `MAS共享配置` ("MAS Shared Configuration") or `MAS独立配置` ("MAS Independent Configuration"). You can no longer select a real BetterGI OneDragon configuration as the base.
- **Reward pickup party:** a shortcut for the party used to collect rewards in this run. Leave it empty to keep the existing reward pickup party.
- **General combat party:** the in-game party name used as the fallback for all combat tasks. Leave it empty to keep BetterGI's existing setting. If a task in the right column has an explicit party, or Team configuration below matches a party to a scene, that more specific setting wins.
- **General battle strategy:** the auto-battle strategy used as the fallback for all combat tasks. Leaving it empty is equivalent to BetterGI's built-in `根据队伍自动选择` ("Auto-select based on party"). Available strategies come from `.txt` and `.json` files under `{RootPath}/User/AutoFight/` (including subdirectories), displayed as relative paths without extensions; if both formats share a name, `.json` wins. The list is rescanned from the actual files each time it opens, so adding or removing a script does not require changing the MAS program.
- **Advanced strategy settings:** centrally manages AutoFight's advanced parameters; it is not where you choose the combat script. See below for details.

Under MAS-managed modes, these values, the flow switches and order, and the task settings are saved automatically after editing; there is no separate **Save task** button to click. If saving fails, MAS displays a notice and reverts to the last successfully saved state (parameter drafts are kept for retry); changing rows or leaving the page also attempts to save first. If a save failure is reported, stay on the page and retry rather than assuming the edit has taken effect.

### Three-flow overview

The **Flow settings** area always lists three flow cards in the order below. Click a flow header to expand or collapse it; the capsule switch on the right controls whether the whole flow is enabled. Expanding or collapsing is only a view state; it does not change configuration or execution.

| Order | Flow              | Default for a new account                                                              | What it contains                                                                                                                                       | Reordering                                                                 |
| ----- | ----------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| 1     | **Activity flow** | Master switch on; the three specific activities off by default; currently only skipped | Three limited-time activities: Ley Line Overflow (ley line blossoms), Adeptal/Elemental Overflow (domain materials), and Stygian Onslaught (artifacts) | Fixed order; no reordering needed                                          |
| 2     | **Daily flow**    | On                                                                                     | Stamina → Resin synthesis → Daily rewards; you can also enable an extra Resin synthesis before Stamina                                                 | Fixed outer order; only the combat instances inside Stamina can be dragged |
| 3     | **Free flow**     | Off                                                                                    | Non-default content you add yourself: config groups, JavaScript scripts, keyboard/mouse recordings, and map tracking                                   | Items inside Free flow can be freely reordered                             |

Each account run tries the flows in the fixed order **Activity → Daily → Free**. A flow that is off, has nothing enabled to run, or is safely skipped is recorded only as skipped, not as a failure. The three flows have distinct responsibilities: default stamina, resin, and reward tasks can only be configured in the Daily flow, and Free flow cannot add them.

### Activity flow (entry reserved; currently skipped safely)

Expanding the Activity flow shows three task buttons in this order:

1. **Ley Line Overflow (ley line blossoms)**
2. **Adeptal/Elemental Overflow (domain materials)**
3. **Stygian Onslaught (artifacts)**

Each task has its own small switch and is off by default; click a button to open its settings. They are three **dedicated instances** and do not share settings with same-type stamina instances in Daily: editing an Activity task does not affect Daily's Auto Ley Line Outcrop, Auto Domain, or Auto Stygian Onslaught, and the reverse is also true. Activity instances do not appear in the Stamina list and cannot be added to Free flow.

The Activity flow cannot execute yet in this version. The specialization has neither a valid host activity schedule nor a strict native BetterGI executor that guarantees "claim only double activity rewards and do not pay when remaining claims are unknown". Therefore, even if you enable the flow and an activity task, a run only records a skip for Activity: **it does not launch BetterGI, does not consume any resin, does not fall back to ordinary farming, and does not affect the following Daily and Free flows.** The card summary displays "Waiting for the host activity schedule and an active event".

You can view and pre-fill settings for the three activity tasks now. Ley Line Overflow and Adeptal/Elemental Overflow exist only for double activity rewards, so their panels are fixed to spending 60 Original Resin (3 runs × 20) and do not offer run-count or resin-type settings; other available fields (targets, parties, strategies, etc.) follow the usual settings for that task type. Stygian Onslaught uses its own full settings page. Until a later build adds execution, treat these three as reserved configuration.

### Daily flow

Daily flow is on by default. When expanded, an **Actual order** line appears at the top and matches the runtime daily order. The outer order of Daily is fixed and is not affected by the old queue or by Free flow:

1. (Optional) **Craft resin before stamina**: appears only when this separate task is enabled and at least one stamina combat instance is enabled.
2. **Stamina**: runs every enabled stamina instance in your arranged order; instances disabled by their row switches do not run.
3. **Resin synthesis**: runs once after Stamina if the regular **Craft resin** task is enabled.
4. **Daily rewards**: runs the enabled items among the fixed **Collect mail → Serenitea Pot rewards → Daily rewards** order.

If Daily flow is off, or has no enabled runnable step, the run records a skip rather than a failure. The two resin-synthesis executions are separate tasks, described below.

#### Stamina

**Stamina** can contain only the four BetterGI built-in combat task types:

- Auto Domain
- Auto Ley Line Outcrop
- Auto Stygian Onslaught
- Auto world boss hunting

A new account starts with one of each, in the initial order **Auto Stygian Onslaught → Auto Ley Line Outcrop → Auto world boss hunting → Auto Domain**. Accounts migrated from the legacy queue keep the relative order, enabled state, and settings of their four combat instances; other task types that used to sit between them no longer keep those positions.

The left column lists stamina instances and the right column edits the selected instance, using the same layout and controls as the legacy queue:

- The Stamina toolbar's **Add** button offers only the four built-in combat types above. You cannot add rewards, resin tasks, custom config groups, JavaScript, recordings, or map tracking here. Multiple instances of the same type are allowed; **Clear** removes all Stamina instances.
- Drag the handle at the start of a row to reorder; the row switch controls whether this instance takes part in this Daily run. Pausing with the row switch keeps the instance and its settings.
- You can rename the display alias, duplicate an instance, or remove it. Duplicating or adding again creates a new independent instance and **does not copy the original's detailed settings**; configure the new one separately. Removing only stops that instance from taking part in Stamina; it does not delete BetterGI's underlying files or affect other instances.
- The right column keeps the same settings as before: the detailed options for each of the four combat task types (weekly tables, resin counts, Training Plan, the boss cumulative cap, and so on) are edited there. When the pane is narrow, click **Zoom**; the dialog and inline editor share the same draft.

All of Stamina runs inside one Daily container, so instance order is the actual execution order, and BetterGI cannot be restarted per advanced strategy as in the old version. If multiple advanced strategies demand different values for the same global AutoFight field, the Daily flow fails safely without launching BetterGI; see [Battle strategies and advanced strategies](#battle-strategies-and-advanced-strategies).

#### Resin synthesis: regular and pre-stamina tasks

Resin synthesis is split into two tasks that can be switched on or off separately, each with its own button and switch:

- **Craft resin**: the regular task, on by default. It runs once after Stamina, whether or not there are any Stamina steps.
- **Craft resin before stamina**: a separate pre-stamina task, off by default. It runs before Stamina only when **at least one stamina instance is enabled**.

Both **share the same resin-synthesis parameters** (crafting bench region, how much Original Resin to keep after crafting, and so on). Click either task to open the settings; editing parameters there changes both tasks.

The actual number of crafts depends on both switches and on Stamina:

- Only regular Craft resin on: one craft after Stamina.
- Only Craft resin before stamina on, with at least one enabled stamina instance: one craft before Stamina.
- Both on, with at least one enabled stamina instance: one craft before and one after Stamina, two in total, using the same parameters.
- Both on but no stamina instance enabled: there is no pre-stamina craft out of thin air; only the regular post-stamina craft remains.

#### Daily rewards

Daily rewards has three numbered task buttons in the fixed order **① Collect mail → ② Serenitea Pot rewards → ③ Daily rewards**. They cannot be dragged. Each keeps its own switch and settings: click a button to open its settings. Collect mail has no extra parameters; Serenitea Pot rewards still lets you set the Realm Depot purchase day and items; Daily rewards still lets you set the region and the Companionship EXP party used before claiming. Disabled items are skipped without affecting the others.

#### Task settings and common rules

The common settings in the right column or dialog are summarized below; the current page and its question-mark tooltips are authoritative for individual options:

| Built-in group                  | Common settings and notes                                                                                                                                                                                                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Collect mail**                | No adjustable specialization fields; collects mail.                                                                                                                                                                                                                                                                                   |
| **Resin synthesis**             | Crafting bench region and how much Original Resin to keep after crafting. Both resin-synthesis tasks share these settings.                                                                                                                                                                                                            |
| **Claim daily rewards**         | Region of the Adventurers' Guild where rewards are claimed; you can switch to a designated Companionship EXP party before claiming.                                                                                                                                                                                                   |
| **Auto world boss hunting**     | Choose a boss, party switch, boss-specific battle strategy, and reward recognition. Choose either **farm until Original Resin is exhausted** or **specify the number of runs**; the latter lets you set the run count, whether to replenish with Transient/Fragile Resin, and the cumulative successful reward-claim cap.             |
| **Auto Ley Line Outcrop**       | Resin exhaustion mode, run count, and whether to use Fragile or Transient Resin. Choose either Daily Ley Line Outcrop or Weekly Ley Line Outcrop: the daily mode sets one party, strategy, region, and type, while the weekly mode has a default row plus separate settings for Monday through Sunday, with execution ticked per day. |
| **Auto Domain**                 | Whether to salvage artifacts and the highest rarity to salvage, reward recognition, Training Plan, resin exhaustion or specified counts for each resin type. Choose either Daily Domain or Weekly Domain; the weekly table sets party, strategy, domain, reward tier, and execution for the default row and Monday through Sunday.    |
| **Auto Stygian Onslaught**      | Battlefield, party, strategy, and whether to salvage artifacts; farm until Resin is exhausted or specify counts of Original, Condensed, Transient, and Fragile Resin. Empty party and strategy fields fall back to the general values at the top.                                                                                     |
| **Claim Serenitea Pot rewards** | Entry method (map teleport or Serenitea Pot gadget), plus Realm Depot purchase day and items; see below.                                                                                                                                                                                                                              |

A few rules that are easy to confuse:

- The general party and strategy at the top are **quick fallbacks**. The dedicated party and strategy fields in the right column of the four combat groups are more specific. In **Auto Stygian Onslaught**, leaving the right-column fields empty falls back to the general values at the top; other tasks follow the same direction of task-specific > general > native default.
- Daily Domain / Weekly Domain and Daily Ley Line Outcrop / Weekly Ley Line Outcrop are pairs of mutually exclusive modes, not things that run together. Empty fields in a weekly table fall back to that table's default row or task-level default settings; if execution is not ticked for the day, that day's Ley Line Outcrop does not run.
- The **cumulative successful reward-claim cap for Auto world boss hunting** works only in the **specify the number of runs** mode. A cap of `0` means unlimited; a positive value counts the current account's successful reward claims across runs, not attempts or Resin spent. Once the cap is reached, that boss step is skipped and noted in the step table; if the remaining quota is smaller than the planned run count, only the remaining number of runs is executed for this round. Later tasks for the account can still continue. The same settings area shows the current total and a **Clear total** button; clearing resets only this stamina instance's count and does not change the cap or other instances. This count is separate from BetterGI's own cumulative field and is not shared between shared accounts.
- The **Training Plan** under Auto Domain is used only when the domain is set to select a domain according to the Training Guide. This page enables automatic calculation of today's run count by default and defaults to moderate farming: future talent-based synthesis income is counted toward the budget, with a default reserve of 7% adjustable from 0% to 20%, so it farms less now but may require more later. Full farming does not rely on that income and uses a 0% reserve. By default, the progression inventory is updated from reward results to adjust the run count dynamically; a recognition failure ends the task by default, and you can instead let it continue with a fixed budget. Low Adventure Rank adaptation and detailed diagnostics are off by default. Diagnostics write OCR raw text, match results, and screenshots to `User/Diagnostics`, so turn them on only while troubleshooting. These are more advanced planning features; for a first setup, keep the defaults and adjust them only after confirming the prerequisite settings are correct.
- **Serenitea Pot purchases** affect only spending at the Realm Depot; Companionship EXP and Realm Currency are still collected as usual. The purchase day is a single choice: `每天重复` (Daily), or `星期一` through `星期日` (Monday through Sunday). Items are multi-select: Fabric (`布匹`), Transient Resin (`须臾树脂`), Hero's Wit (`大英雄的经验`), Wanderer's Advice (`流浪者的经验`), Mystic Enhancement Ore (`精锻用魔矿`), Mora (`摩拉`), Sanctifying Essence (`祝圣精华`), and Sanctifying Unction (`祝圣油膏`). **Selecting no items means no purchase.** The day rolls over at 04:00 game server time; confirm the day and items before spending Realm Currency. If a legacy configuration contains items but no purchase day, the page warns that it currently makes no purchase and asks you to explicitly choose **Restore daily purchases** or **Do not buy**; it will not silently switch you to daily spending.

### Free flow

Free flow is off by default and is only for tasks that are not part of the default daily routine. When enabled and expanded, it shows a left/right layout: the left column is the custom task list and the right column edits the selected item, matching the legacy queue's custom item editor. Even when the Free flow master switch is off, the list contents are retained.

Free flow accepts only **your own non-default content**. The available sources are:

| Type             | Source and meaning                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Config group** | Config groups you created under BetterGI's `User/ScriptGroup` (internal runtime groups are not listed)                                                                                                              |
| **JavaScript**   | Available JavaScript scripts under BetterGI's `User/JsScript`. The script itself must provide a valid entry point and manifest.                                                                                     |
| **Recording**    | Keyboard/mouse recordings under BetterGI's `User/KeyMouseScript`.                                                                                                                                                   |
| **Pathing**      | Path files under `User/AutoPathing`, browsed by folder and selectable in bulk. What players call open-world farming is usually these route tasks, or routes put together as Pathing projects inside a config group. |

Free flow cannot contain the four default combat groups, Resin synthesis, Collect mail, Serenitea Pot rewards, Daily rewards, the three dedicated Activity instances, or runtime internal assets such as `MAS-*`, `MAS切换账号` (MAS Account Switch), `MAS一条龙` (MAS OneDragon), `MAS独立配置` (MAS Independent Configuration), `MAS共享配置` (MAS Shared Configuration), and `MASOneDragon`. Even if written in by hand bypassing the UI, backend validation rejects them on save and before running; temporary internal groups generated at run time never appear in the candidate list.

#### Adding custom tasks

Click the add button to open the **Config group / JavaScript / Recording / Pathing** tabs and choose candidates. You can also type names, separated by semicolons. Adding only adds a reference to Free flow; it does not copy or modify the original script, recording, or route files.

If you need a brand-new custom config group, use **New** in the Free flow toolbar: it creates a real blank config group and adds it to Free flow rather than adding a fake row. Custom groups cannot be created in Stamina.

#### Enabling, ordering, aliases, and removal

- The **capsule toggle** on the right of each row controls whether that item takes part in Free flow. Turning it off keeps the row and its settings and you can turn it back on at any time. If the Free flow master switch is on but no item is enabled, the run records a skip.
- Use the **drag handle at the start of the row** to change execution order inside Free flow.
- **Ctrl-click** selects rows individually; **Shift-click** selects a contiguous range. With two or more rows selected, a batch bar appears for enabling, disabling, or removing them.
- **Rename** changes the display alias in MAS; it does not rename BetterGI's real config group or script file. Built-in names are not managed by Free flow.
- **Copy / Save as** only appends another reference row, used to make the same config group appear multiple times; it does not deep-copy the underlying config group JSON or script parameters. If you truly need independent content, create a new config group and configure it separately.
- **Remove** only takes the row out of Free flow; it does not delete the underlying BetterGI config group, script, or route file. To stop a task only temporarily, use the capsule toggle instead.

#### Group projects, pathing movement, and group combat

When you select a custom row of the config group type in Free flow, the right column is organized into tabs: **Group projects**, **Advanced Battle Strategy**, and, when applicable, **Pathing movement**.

A config group can contain three kinds of projects in sequence: **Javascript**, **Pathing** (map tracking), and **KeyMouse** (keyboard/mouse recording). Adding, ordering, enabling or disabling projects, and editing their settings work as in the legacy custom config group editor:

- If the script author declared settings for a JavaScript project, the corresponding form is shown. You are editing script parameters here, not source code, and not arbitrary parameters the author did not expose.
- If a README is present, it can be read on the **README** tab.
- Project order and flow row order are two separate levels: Free flow decides when each config group runs, and project order decides which project runs first inside that group.

The first time you edit group-level settings for a JavaScript, Pathing, or Recording item, MAS creates an editable copy for the current configuration source. It does not directly overwrite BetterGI's original script or path files.

**Pathing movement** is **a custom config group's own group-level pathing settings**, not the global map-tracking settings. It applies only to projects that actually enter the map-tracking executor: Pathing projects use it directly, while a JavaScript project uses it only if the script itself calls map tracking or reaches it through a group-level entry such as the default combat workflow. This page does not change script logic. A group shares one copy, so two routes in the same group cannot have separate settings here.

**Use this group's movement config** in the right column is the master switch. **Turning it off does not stop movement**; it makes the whole group use BetterGI's global map-tracking conditions instead. Group team selection, movement parameters, and group combat values go dormant but are retained. The available settings fall roughly into these groups:

- **Movement assistance:** auto pickup, auto sprint, automatic skipping of unexpected dialogue, the interval for automatic gadget use, and low-HP recovery at any waypoint / only at teleport waypoints / never.
- **Team and avatar slots:** use the native default, follow the general combat party, use a specified party, or keep the current party; primary walking slot, support slot, support skill interval and hold toggle, and whether to visit a Statue of the Seven before switching parties.
- **Automatic movement:** Precise approach (suited to gathering, slowing between nodes) or Continuous movement (suited to farming routes); movement-skill avatar and frame interval, movement-skill distance, approach stop distance, switching to a walker on approach, and character-specific options such as Mavuika's jump-fly and disabling sprint. The page shows only fields meaningful for the current movement-skill avatar; hidden values are preserved.

Character- and route-related options affect actual movement and skill use. Do not change a wide range of values without reading their descriptions; when unsure, leave the master switch off and use the global settings. Changes on this page take effect only after they are saved successfully and the task is run again.

The adjacent **Advanced Battle Strategy** tab manages the group-level settings **for this custom config group** when it uses normal AutoFight internally, such as the strategy name, automatic combat-end detection, post-combat pickup, and timeouts. It is not a case of "off disables combat": turning off **Use group-level combat config** only falls back to the global auto-combat settings. Turning it on automatically enables the group's movement config. It applies only to Pathing or scripts that actually trigger normal AutoFight; keyboard/mouse recordings and similar projects are not affected. Some fields also distinguish TXT from JSON battle scripts.

### How the three flows actually run

- **Configuration is prepared once.** Each account run first completes the pre-task script, game update check, account switch (per instance setting), and configuration parsing once, then tries Activity → Daily → Free in order. Each flow's enabled items, order, and parameters are fixed at the start of this run.
- **Daily launches once.** When Daily flow is on and has at least one runnable step, MAS launches BetterGI once with the native OneDragon container `MAS独立配置` ("MAS Independent Configuration"). MAS builds the container's order: optional pre-stamina resin synthesis → the embedded **Stamina** script group (running all enabled combat instances in your order, with their own settings, team matching, advanced strategies, boss cumulative caps, and so on) → optional post-stamina resin synthesis → enabled daily rewards. The container is forced not to close the game when it finishes; MAS handles the game at the very end of the whole account run.
- **Free launches once.** After Daily finishes and cleans up its runtime files, if Free flow is on and has enabled items, MAS launches one separate BetterGI execution layer for Free only. It does not include stamina tasks or daily rewards, and it does not switch to a native OneDragon.
- **The game stays alive between flows.** Daily and Free each use one independent BetterGI process, but Genshin is not restarted or closed between them; the game is handled only at the end of the whole account run according to the instance's **Close the game after tasks finish** setting.
- **Failures are not rerun automatically and do not switch engines.** Each flow launches BetterGI normally at most once per dispatch. If Daily fails normally or is marked partially complete, an enabled Free flow still continues; a skipped flow is not a failure. If a flow fails or is cancelled and runtime recovery is unconfirmed, or BetterGI's exit is unconfirmed, that flow and the subsequent flows are blocked; MAS keeps the receipt and retries cleanup only after confirming the process has exited. The final account result combines each flow's actual result in fixed order; when every flow was skipped because nothing was enabled to run, it displays "本次未执行任何流程" (no flow was executed this run), which is not a failure. Reaching the total account time limit is reported explicitly as a timeout; failures in prerequisites such as game updates or account switching mark all three flows as blocked by that prerequisite instead of as normal skips.
- **The runtime site is restored.** When each flow ends (including failure or cancellation), MAS first confirms BetterGI has exited, then restores the slot, temporary config groups, and global AutoFight fields that flow wrote; these changes never write back into the configuration you saved in AUTO-MAS. If all flows are skipped, the account is not treated as failed.

Run logs and dispatch logs print three fixed-order summary lines, for example:

```text
活动流程：跳过 — 活动日程不可用或已过期 | 日常流程：完成（BGI 启动 1 次） | 自由流程：跳过 — 流程已关闭
```

The Activity flow never executes yet; the Daily and Free parts in this example are what the current version actually launches. Beyond the run logs, the statistics notification summary, full text, plugin-generated HTML, node details, and history snapshot are all organized and traceable by these three flows.

### How the legacy single queue is migrated

After you update the plugin, **the first time you open the account's Flow settings**, the specialization migrates the old single queue into the three flows in place and saves it: Shared configuration writes to the shared section, Independent configuration writes to the account section. Until migration is saved (for example, if the account page has not been opened since upgrading), the account still runs on the old single-queue logic; once the three-flow UI is shown, later runs use the three-flow runner. After upgrading, open every account that used the old queue and review the migration result right away.

The migration rules are:

- **The four combat rows** in the old queue (Auto Domain, Auto Ley Line Outcrop, Auto Stygian Onslaught, Auto world boss hunting) move into Daily flow's **Stamina**, keeping their relative order, final enabled state, instance, and Plan parameters. Instances that were off stay off.
- The old **Resin synthesis** becomes the regular **Craft resin** task in Daily. It stays on or off as before, and its region, keep amount, and other parameters are retained. The new **Craft resin before stamina** is a separate new task that is off after migration.
- The old **Collect mail, Serenitea Pot rewards, and Daily rewards** move into Daily rewards. Their enabled state and settings are retained, but their positions are normalized to Collect mail → Serenitea Pot rewards → Daily rewards.
- **Custom config groups, JavaScript, recordings, map tracking, and other non-default rows** move into **Free flow** in their original relative order, keeping display name, type, and enabled state. Whether Free flow is enabled is derived from whether the old version would actually run those custom items; with no custom items, Free flow is off.
- The **Activity flow** is three new dedicated settings, all off by default. They do not copy parameters from daily combat and never start spending resin automatically.
- The old cross-category mixed order no longer applies. For example, if resin synthesis used to sit before combat or a custom group sat between two daily tasks, after migration the fixed Daily outer order is still "(optional pre-stamina craft) → Stamina → Resin synthesis → Daily rewards", and custom items run uniformly after Daily in Free flow.
- The old queue, group fields, and so on remain as compatibility data, but after migration they are no longer the basis for running. Opening the page again does not add instances again or overwrite your saved three-flow configuration.

## Team configuration: automatic party selection by combat scene

Below Task configuration is a separate **Team configuration** area. Its master switch is **off by default**. In that state the table data is kept, but only the general party at the top remains in effect; custom parties do not take part in scene matching. To use the table, turn the master switch on first.

### General party and custom team rows

The first row, **General party**, is fixed, always enabled, and cannot be deleted or dragged. It corresponds to the general combat party and strategy at the top, serves as the fallback when no scene matches, and always uses the fixed `默认高级策略` ("Default advanced strategy"). Other rows are created with **Add team** and each contains:

- **Team name:** must be an actual party name in the game and cannot be duplicated. MAS only switches to a party you already have; it does not edit your in-game lineup.
- **Battle strategy:** the auto-battle script used by this team. Leaving it empty can follow lower-level task or general strategy settings. **Advanced strategy:** assigns this team a set of advanced AutoFight parameters; when empty or invalid, it falls back to the default advanced strategy.
- **Note** and one or more **combat scene conditions**. One row can have Domain, Ley Line Outcrop, and Boss conditions at once, with one or more conditions under each scene. The row itself must also be enabled.

### Matching rules and priority

- Scene matching is **exact**: a Domain matches the actual Domain name to run, a Ley Line Outcrop matches region + Ley Line type, and a Boss matches the Boss name. Region, reward tier, and similar controls on the page are for grouping and selection only; they do not add fuzzy matching, and a merely similar target is never selected.
- Scene-based team selection currently covers only **Auto Domain, Auto Ley Line Outcrop, and Auto world boss hunting**. Auto Stygian Onslaught has no scene table; choose its party in its task settings in the right column or use the general settings at the top.
- When multiple enabled teams meet the same scene conditions, MAS randomly picks one and fixes the choice before this run starts, so it does not change teams halfway through a task. Rows are not a first-come-first-served priority order.
- When no team matches, MAS does not force a party switch. It continues to fall back in order to the more specific task/date settings, the general party at the top, and BetterGI's native default.
- A scene-matched team has the highest priority: it can override the party selected for that combat by the right-column task settings or the weekly table, but it **does not change which Domain, Ley Line Outcrop, or Boss you are farming today**. It only decides which team fights.

## Battle strategies and advanced strategies

There are two similarly named kinds of settings on the page, with different purposes:

1. **Battle strategy (script):** the BetterGI AutoFight script that actually decides how to cast skills, namely a `.txt` or `.json` file under `User/AutoFight`, or the built-in `根据队伍自动选择` ("Auto-select based on party"). The general battle strategy at the top, the strategy fields in the task's right column, and the strategy on a team row all select this kind.
2. **Advanced strategy (parameter preset):** parameters outside the script that tune AutoFight recognition, combat-end detection, shield/healing assistance, timeouts, pickup, and similar behavior. It is neither a combat script nor a filename in the native AutoFight directory.

### Managing advanced strategies

Click **Advanced strategy settings** at the top to open the manager. The first entry is always the fixed identifier `默认高级策略` ("Default advanced strategy"); it cannot be renamed or deleted, but its parameters can be edited. You can create, copy, rename, and delete other named strategies; names can be up to 40 characters. Deleting a strategy that is in use warns how many teams are affected; those teams then fall back to the default advanced strategy.

Advanced strategies now use a **complete default baseline plus custom deltas** model for accounts already migrated to the three flows; legacy single-queue accounts that have not been migrated keep the old model:

- **The default advanced strategy stores the complete baseline.** The first time the advanced strategy editor is opened (including the first edit of a newly created account), MAS reads a complete snapshot from BetterGI's current native AutoFight and leyline `fightConfig` as the default values; fields missing from the native configuration are filled with built-in defaults. The new format is written back only after you save the editor; even if a legacy save never opens the editor, the runtime resolves it in memory by the same rules.
- **Named strategies store only the differences you explicitly change.** At run time MAS first takes the default advanced strategy's complete effective values, then overlays that named strategy's deltas; you no longer need to repeat values you want to inherit. Clearing a field restores it to inherit from the default or the original setting. The default team, and every task or team that leaves its strategy empty or falls back to the default advanced strategy, uses this baseline.
- **The default snapshot does not follow the native interface automatically.** Once fixed, later edits to the same field in BetterGI's native interface do not enter the existing MAS configuration. To adopt new native values, check them and update the advanced strategy in MAS manually.
- **Legacy custom strategies keep their previous effective behavior after upgrading.** Migration writes the required explicit differences for each scope's real values (including the leyline's own native values), so legacy custom strategies do not silently change to new default-strategy values just because they can now inherit. You can clear those differences in the editor when you want them to start following later changes to the default strategy.

Each strategy is divided into scopes: General, Domain, Ley line blossom, Boss, Stygian Onslaught, and Custom configuration group. Here "General" is not written unconditionally to every task: each field lists the tasks it applies to and can take effect per task type. Fields left unset or marked as inherited continue to use the default advanced strategy baseline for built-in combat; custom config groups in Free flow consume only overrides you actually authored in their group-level advanced strategy, and without real overrides keep their original native group settings rather than being rewritten by the built-in full default snapshot. Under the three flows, these advanced parameters are applied temporarily for the lifetime of the flow and restored when it ends, fails, or is cancelled; neither case requires editing BetterGI's native AutoFight files manually.

#### Advanced strategy conflicts with the three flows

All Stamina combat in the three-flow mode runs inside one BetterGI process, so MAS can no longer restart the process per strategy to switch global parameters as in the old version. Before launching Daily, MAS compares the **complete effective parameters** of every enabled stamina instance, not just the fields each one explicitly wrote:

- For any shared AutoFight field, if the final effective values differ between instances — including "A changed a value while B left it inherited" — MAS treats it as a conflict. The whole Daily flow is marked failed and skipped: **BetterGI is not launched for this run, and MAS does not continue with just one of the strategies**. An enabled Free flow still runs afterwards.
- Ley line blossoms use their own `autoLeyLineOutcropConfig.fightConfig` rather than borrowing the shared `autoFightConfig`, so different values from other combat types are not a false conflict and are not cross-applied.
- Only when all stamina instances have the same final effective values on shared fields can they run together in the same Daily flow; at run time MAS applies only the values that differ from native. If a conflict occurs, give the affected instances the same advanced strategy or the same effective values, or restore one side to inherit / Default advanced strategy, then run again.

### Three common ways to use them

- **You only want to change the combat script:** select a `.txt` or `.json` strategy under the general, task, or team strategy setting. You do not need to create an advanced strategy.
- **One team needs its own AutoFight tuning:** create a named strategy in **Advanced strategy settings**, then select it in the **Advanced strategy** column of that team's row. It is applied to the applicable task scopes only when the team actually fights; the default team always uses the default advanced strategy.
- **You want all built-in combat to share some tuning:** open the **Advanced Battle Strategy** tab in the right column of any of the four combat groups, enable **Enable shared combat defaults**, and fill in the applicable shared options; it is off by default. Shared combat defaults are folded into the default advanced strategy baseline when that baseline is first created or migrated. Later edits to shared defaults sync only the default fields that still equal the old shared values; fields you have manually changed to other values stay as they are. At run time there is no longer a separate second global shared-defaults layer. This applies only to built-in combat and is not forced onto custom routes that inherit native behavior. Tuning specific to a custom config group is configured separately on its own **Advanced Battle Strategy** tab.

These advanced options are aimed at users familiar with AutoFight. Most ordinary tasks are fine with the default or inherited values. Incorrect combat-end detection, targeting, or shield/healing assistance can make combat behave unusually; if so, first restore inheritance or the default and retry.

## Notifications, statistics, and troubleshooting

Notification channels and the account notification master switch are still managed by the usual AUTO-MAS notification settings. Starting with adapter `2.0.5.261230`, run logs, the statistics notification summary, full text, plugin-generated HTML, the account result title, node details, and the history snapshot all derive from the same structured three-flow report instead of the legacy mixed "execution layer / OneDragon" phases:

- **Grouped by flow.** Notifications and reports are organized as Activity → Daily → Free: embedded Stamina steps and their native resin and reward tasks belong to Daily; Free scripts and routes belong to Free. Full text and HTML list each step and duration under its flow heading; compact summaries keep every visible flow's result and reasons needing attention. Task names come from the task table materialized for this run or explicit step markers; when the name cannot be determined unambiguously, the report shows "未确认任务（进度 x/N）" (unconfirmed task, progress x/N) and never uses a process log line as the task name.
- **State and warnings are separate.** Flow states distinguish completed, partial, skipped, failed, cancelled, and blocked. Failed steps, partial completion, and explicit upstream warnings count as needing attention and do not turn a warned success into a failure. Internal character-combat thread logs (avatar switching/unstuck, skill cooldowns, avatar and party recognition, seek loops, condition evaluation, internal combat-strategy or behavior-tree exceptions, and similar messages) no longer count as step issues or warnings; task outcomes still follow BGI's final result and task-level failure or fatal evidence.
- **Resin exhaustion is a completion note.** BGI 0.69 finishes explicitly because resin is exhausted, insufficient, or used up; legacy termination messages that treated insufficient resin as an exception; stopping boss runs because "replenishment resin is not enabled in specified-count mode"; and "no need to craft Condensed Resin" are all displayed as "完成（附注：…）" (completed with a note). They do not count as skipped, failed, or warned. Missing usable resin options, page or OCR errors, invalid parameters, and unrelated failures remain warnings or failures.
- **Inactive flows no longer clutter notifications.** When a flow is off or has no runnable task after enabling, notification summaries, body text, HTML, and the account result title no longer show that flow; the full structured report and history snapshot still keep its state. Skips that need explanation — executor not ready, activity schedule unavailable or no active event, already completed today, needs attention, or a safety block — are still shown with their reasons.
- **All-skipped and timeout get their own wording.** When every flow is skipped because it is off or has nothing to run, the account result is "本次未执行任何流程" (no flow was executed this run): not a failure, and not shown as a green success. Exceeding the total account time limit is reported explicitly as a timeout; flows that never started are attributed to the account time-limit block, while already completed or independently failed flows keep their results. If a prerequisite such as a game update or account switch fails, all three flows are recorded as blocked by that prerequisite rather than as normal skips.
- **History state and replay follow the final report.** History record status is determined by the final report: records with failed steps or warnings needing attention are archived as abnormal. Failure replay covers partial failures and warnings, at most one per account run, attached to the last abnormal record; see Instance settings above for the exact trigger. Legacy flat drop counters remain compatible for aggregation, and the last history record also stores this run's structured report snapshot for troubleshooting and future UI use.

The BetterGI specialization adds the following display and diagnostic options:

| Option                      | Default        | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Collect node details**    | Summary        | Located in Basic information. Controls how key moments appear in the task report: Off does not collect node details; List shows each one with its time on its own line; Summary groups them by succeeded/failed/skipped. Under the three flows, nodes carry their owning flow (Activity, Daily, or Free). When the notification master switch is off, this dropdown keeps showing its current value but cannot be edited.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Drop statistics**         | On             | Uses BetterGI's **reward recognition**. Under the three flows, only the Daily container that actually runs enables reward recognition for Auto Domain and Auto world boss hunting temporarily and restores it when the flow ends, fails, or is cancelled; Free flow and your persistently saved settings are not rewritten. Only positively recognized rewards count. The total, per-flow totals, and per-step detail when attribution is unambiguous all derive from the same reward events: full text lists them by flow and step, compact summaries show the source totals. Empty recognition, skipped recognition, and parse failures are kept separate: when some rounds were not recognized or failed to parse, the report notes "only the confirmed part, not the full yield"; when no result was obtained at all it says no reward-recognition result was obtained and that this does not mean zero drops. It is also not the same switch as **update progression inventory from reward claims** in the Training Plan. To stop the specialization from changing reward recognition, turn off Drop statistics here first. |
| **Error screenshots**       | Save only      | When an explicit error is logged or an execution step fails, MAS makes a best-effort capture of the **Genshin window's client area** without reading desktop pixels. It therefore skips capture when the window is occluded or the image cannot be confirmed, and a capture failure never affects the task outcome. At most 4 screenshots are attempted and kept per account per run. Save only writes to local `debug/bgi-task-errors`; Save and push also attaches screenshots to the final proxy-result notification, depending on whether the notification channel supports images. Screenshots may contain in-game information; use Save only or Off if you do not want them shared externally. This is an independent diagnostic path that still captures on error signals and is not disabled by the character-combat log noise reduction above.                                                                                                                                                                                                                                                                          |
| **Open-world route report** | Follow general | Affects only the dedicated report nodes for world-map route tasks. Follow general keeps the existing step table. Off hides route nodes and produces no route section, but failures still count toward the real outcome. Brief summarizes successful/attempted routes by mutually exclusive material category and notes partial completion, unconfirmed results, or skips. Detailed lists each route's category, name, status, duration, and reason under its owning flow. Brief and Detailed output a dedicated route section instead of repeating those nodes in the general step table. The three flows freeze route identity and classification before temporary config groups are cleaned up, so statistics remain accurate afterwards; the report mode affects display only and never decides flow or account success. The route section is independent of Collect node details: even when the latter is Off, routes are still output according to the mode selected here. Ordinary warning-level "map tracking did not finish" is no longer treated as success. Screenshots remain controlled by Error screenshots.        |

In addition, an account's run history keeps results for runs where the daily tasks finished but closing the game failed; error screenshots and logs generated by failed three-flow runs are also saved as usual. OBS Failure Replay is an OBS capability and error screenshots are a specialization diagnostic; neither substitutes for the other. For the cumulative world boss reward-claim count, notification options, and backup scopes, see their respective sections above.

## FAQ

### Where did the old OneDragon queue go after upgrading? Why does the order look different?

The task configuration managed by MAS is now the three flows Activity, Daily, and Free under **Flow settings**. The first time you open the account page after upgrading, the old queue is migrated automatically: the four combat types go into Daily's Stamina; mail, Serenitea Pot rewards, daily rewards, and resin synthesis move to the fixed daily order; custom config groups, JavaScript, recordings, and map tracking go into Free flow and run after Daily. The old cross-category mixed order is intentionally not kept; this is part of the fixed responsibilities of the three flows. See [How the legacy single queue is migrated](#how-the-legacy-single-queue-is-migrated) for the mapping. If you still see the old single-queue interface, the installed plugin does not include the three flows yet; it is not a migration failure.

### Why does the Activity flow keep showing waiting or skipped, even when I turned its tasks on?

The Activity flow does not yet have the final execution pieces in this version: both the host activity schedule and BetterGI's strict native "activity double rewards only" executor are not ready. To avoid spending resin by mistake, the specialization safely skips the whole Activity flow before running: it does not launch BetterGI and does not substitute an ordinary Auto Ley Line Outcrop, Auto Domain, or Auto Stygian Onslaught task. Turning an activity task on only records your intent and parameters in advance; it does not bypass this safety limit. Daily and Free are unaffected and run as usual.

### I turned on "Craft resin before stamina", so why didn't resin get crafted twice?

Check three things: whether the pre-stamina switch is on; whether the regular **Craft resin** switch is also on (they are independent, so with only the pre-stamina switch on, there is only the pre-stamina craft); and whether at least one instance in Daily's **Stamina** is enabled. With no enabled stamina instance, the pre-stamina craft is not performed and only the regular one remains, if that one is on. Also, the pre-stamina and regular tasks share the same synthesis parameters; editing one panel affects both.

### Daily reports an advanced strategy conflict and did not launch BetterGI. What should I do?

In the three flows, Daily's Stamina launches BetterGI only once, and MAS compares the **complete final effective advanced parameters** of every enabled instance, not only the fields each one explicitly wrote. If the final effective values of any shared AutoFight field differ — including "A changed it while B left it inherited" — MAS declares a conflict: the whole Daily flow fails and is skipped without launching BetterGI for this run, while an enabled Free flow still runs. Ley line blossoms use their own `fightConfig`, so values differing from other combat types are not a false conflict. Make the affected instances use the same advanced strategy or the same final effective values, or restore one side to inherit / Default advanced strategy, then try again.

### Why does the default advanced strategy now contain a whole set of values, and why do native edits not take effect?

Advanced strategies now work as a **complete default baseline plus custom deltas**: the default advanced strategy stores a complete snapshot read from native AutoFight and leyline config when the configuration is created or the editor is first opened, while named strategies store only your explicit changes and inherit the defaults. The snapshot is fixed and does not follow later edits in BetterGI's native interface; to adopt new values, review and update the advanced strategy in MAS manually. A legacy save produces a migration draft when its advanced strategy editor is opened for the first time and writes the new format only after you save. Migration writes explicit differences so legacy custom strategies keep their previous effective behavior; clear those differences when you want them to follow the default strategy.

### Why is a flow missing from the notification? Did it not run?

Starting with `2.0.5.261230`, when a flow is off or has no runnable task after being enabled, the notification summary, body text, HTML, and account title omit it to reduce clutter. It is still present in the full structured report and history snapshot, and its state still counts in the account result. If a flow was skipped because its executor is not ready, the activity schedule is unavailable or no event is active, it already completed today, it needs attention, or a safety block applied, the notification still shows it and the reason, so "why it did not run" is never hidden.

### The notification says "完成（附注：树脂不足…）" or "无需合成浓缩树脂". Is that a failure?

No. When BGI finishes explicitly because resin is exhausted, insufficient, or used up; when legacy versions treated insufficient resin as a termination exception; when specified-count boss runs stop because replenishment resin is not enabled; or when it reports "no need to craft Condensed Resin", the report shows only a normal completion note. These do not count as failed steps, items needing attention, or warnings, and such steps do not cause a false missing-drop report merely because they had no reward recognition. Missing usable resin options, page or OCR errors, invalid parameters, and unrelated failures still remain warnings or failures.

### When is a failure replay saved? Why can a successful finish still have one?

If the account run ultimately has a failure, partial completion, or failed steps/warnings requiring attention (including BGI printing a successful finish while the plugin reports failed or warned steps), and BetterGI was actually launched during this run, the run was not manually cancelled, and the OBS Failure Replay service is available, enabling the switch makes cleanup attempt to save one replay. At most one replay is kept per account run and attached to the last abnormal history record; a later successful flow does not steal the attachment or make it attach to a successful record. It is not saved when the whole run completes with no warnings, when manually cancelled, or when OBS conditions are not met; a failed replay save never affects task results.

### Why do the three flows require AUTO-MAS to run as administrator?

BetterGI requests elevation for itself when it runs. A non-elevated AUTO-MAS cannot take over or terminate the elevated BetterGI and may leave a leftover instance that swallows later launches. The three-flow runner therefore checks permissions before launching BetterGI and stops with an error when AUTO-MAS is not elevated. Right-click AUTO-MAS and choose Run as administrator. That said, legacy accounts that have not been migrated still start under the old logic and only log a notice when AUTO-MAS is not elevated; they are not blocked by the three-flow precheck.

### Why did Daily and Free each launch BetterGI? Can they be combined?

The three flows divide the work: Daily uses one native BetterGI container to finish (optional pre-stamina craft) → Stamina → (optional post-stamina craft) → daily rewards in one process; Free is not part of the default daily routine and runs separately in one execution-layer launch after Daily cleans up. The game is not restarted between the two launches, and it is closed only at the end of the whole account run according to the setting. The tradeoff is that each flow launches normally at most once per dispatch and is not retried automatically on failure; the benefit is that Daily runs continuously in one process, while custom content keeps its original free ordering and advanced settings.

### In Independent mode, do I still need to open BetterGI and edit `MAS独立配置`?

No. The three flows, tasks, teams, and advanced strategies for Shared and Independent are all edited in MAS, and **Configure BetterGI** does not appear in either mode. The MAS slot at run time is a temporary materialized result, not a draft for you to edit, and is restored according to the receipt after the run ends or fails. BetterGI's native interface is only for Native configuration and for the initial environment setup such as login and game paths.

### Why does changing a configuration in BetterGI's native interface not change it in MAS?

Shared and Independent are based on MAS's own templates or copies and no longer read your original native OneDragon configuration. Edits in the native interface only matter for Native configuration (or when BetterGI is running by itself). To keep managing the account with MAS, edit it on the account page. If you want BetterGI to maintain the whole configuration, switch the source to Native and select the corresponding OneDragon name.

### Switching between Shared and Independent seems to change my configuration. Did I lose it?

They are intentionally separate copies. Switching to the other source does not merge automatically; use **Add to shared configuration / Add to independent configuration** to copy explicitly. The original side is retained. Flow switches, order, and parameters are part of the task configuration and are read from or copied with the current source. Shared edits affect every shared account, so before placing tasks, teams, or advanced strategies into Shared, confirm that those accounts really can use them together. Private settings such as notifications stay per account and are not shared along with tasks. If something was overwritten by mistake, check the backups with the relevant scope under **Config restore**.

### Why do several accounts show Shared, yet have different cumulative boss reward-claim counts?

This is intentional. Tasks and teams are shared, while successful boss reward claims are still recorded per account so that one account does not use up another account's quota. Clearing the count also clears only the current account's count.

### Do I need to save again after editing a task? What if saving fails?

Task fields under MAS management submit automatically, including flow switches, task switches, drag order, and parameters; there is no whole-page **Save task** button. A failed save displays a clear notice: switches and order return to the last successfully saved state, parameter editors keep the current draft, and switching groups or leaving the page also attempts to persist first. If saving still fails before you leave, you can choose **Stay and retry** or confirm **Discard unsaved changes and leave**. Do not try to "force it to apply" by switching rows repeatedly.

### To stop using a task temporarily, what is the difference between turning its switch off and removing it?

The master switch on the right of a flow card turns off the whole flow while keeping its configuration. The small switch on a row or task button pauses only that item or instance and also keeps its settings. Removing deletes the reference from the flow without deleting BetterGI's underlying files or the original instance's Plan parameters; adding it again later creates a new independent instance whose settings you must check again. Prefer turning a switch off when you only want to pause.

### I changed Team configuration but the party I chose is not being used. How do I troubleshoot it?

Check in this order: whether the Team configuration master switch is on; whether the team row is enabled; whether you entered a real in-game party name exactly as it appears; whether the matched scenes cover the actual target of this run (Auto Stygian Onslaught does not support scene-based team selection); and whether several teams matched at once and one was chosen randomly. If the team needs its own advanced strategy, also verify that the advanced strategy reference is valid. Leaving it empty or pointing to an invalid reference falls back to the default advanced strategy.

### Why does the battle strategy dropdown contain an option I never created? Why is my script missing from it?

`根据队伍自动选择` ("Auto-select based on party") is the built-in BetterGI default, not a file created by MAS. All other options come in real time from `.txt` and `.json` files under `{RootPath}/User/AutoFight` (subdirectories are supported), shown as relative paths without extensions. Make sure the path is correct, the files are readable, and they are in a strategy format supported by BetterGI. If you place both a `.txt` and a `.json` with the same name, only one option is shown and `.json` takes precedence.

### Why is there no screenshot when an error occurs, or no image in the notification?

Confirm that the account's **Error screenshots** is not Off. Save only writes locally and never pushes; Save and push still depends on whether the channel displays images. Capture is attempted only when error signals or a failed cleanup are recognized, so ordinary warnings do not necessarily trigger it. At most the configured number of screenshots is kept per account per run, and the capture is skipped by design when the window is occluded, the image is solid color, or the picture cannot be confirmed. A failed capture does not change task results; for troubleshooting, check the run log and the task report together.

### Can I run several accounts at once after enabling Shared configuration?

Sharing configuration does not by itself provide concurrency. It only shares configuration; it does not duplicate the BetterGI installation or make multiple processes safe to use the same global configuration. In the main session, accounts under the same installation must still run sequentially. To run in Desktop Sessions or Local multi-user RDP, use AUTO-MAS's execution-session features as described in the [Desktop Session compatibility table](/en/docs/script-guide/#desktop-session). With any session mode, operating manually at the same time or force-killing a running MAS/BGI process may cause configuration cross-writes or leave temporary changes behind.
