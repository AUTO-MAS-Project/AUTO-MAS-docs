---
title: BetterGI Configuration Guide
description: Genshin Impact - BetterGI specialization configuration guide
date: 2026-12-26
---

# BetterGI Configuration Guide

## Desktop session

**Supported.** Use an administrator channel account for Local multi-user RDP.

See the [Desktop Session compatibility table](/en/docs/script-guide/#desktop-session) for the applicable build and queue requirements.

Desktop Sessions are an AUTO-MAS **execution-session** capability: choose where a queue item runs through its execution session. When running BetterGI in Desktop Sessions or Local multi-user RDP, leave the game controller at its default **PC - foreground**. The **PC - desktop clone** option in instance settings is still an unavailable game-controller placeholder and is a separate feature.

## Understanding how the specialization works now

**BetterGI (BGI)** is a third-party tool for Genshin Impact. It handles the actual execution, including recognizing the game screen, automated combat, and map tracking. AUTO-MAS's BetterGI specialization plugin manages accounts, switches configurations, arranges tasks, saves results, and sends notifications.

Unlike earlier versions, the specialization is no longer just a handful of extra switches layered onto BetterGI's native interface: **under the Shared configuration and Independent configuration sources, AUTO-MAS manages the complete task configuration.** In most cases, you only need to edit in AUTO-MAS and do not need to create a OneDragon configuration in BetterGI first. Only when you explicitly choose Native does the account directly use the configuration saved by BetterGI itself.

This guide reflects adapter 2.0.3 with AUTO-MAS v5.10.0-beta.4. In this guide, "on" means the capsule toggle is lit.

<Box :items="[
{ name: 'BetterGI GitHub', link: 'https://github.com/babalae/better-genshin-impact', image: { light: '/icons/github.svg', dark: '/icons/github-dark.svg', }, },
]"/>

## Installation and quick start

1. Download and extract BetterGI from the [official BetterGI repository](https://github.com/babalae/better-genshin-impact). A path without Chinese characters is recommended. Open BetterGI once first to complete basic setup such as signing in and setting the game path.
2. Install and enable the **BetterGI** specialization in the AUTO-MAS **Plugin Center**. AUTO-MAS and the plugin versions must be compatible; adapter 2.0.3, which this guide covers, requires `auto-mas-core==5.10.0b4`, corresponding to AUTO-MAS v5.10.0-beta.4.
3. Create a BetterGI instance, select the installation folder containing `BetterGI.exe`, and configure program updates, game options, and run options as needed.
4. Add an account, enter the game account, server, and game client path, choose a configuration source, and configure the account's OneDragon tasks.
5. Add the account to the scheduling queue.

> **Upgrading from an older version:** AUTO-MAS recognizes legacy built-in BetterGI instances during an upgrade and keeps their existing accounts, queues, and configuration folders, so you do not need to recreate them. Old configurations are migrated compatibly when loaded. After upgrading, it is still a good idea to review the configuration source, team configuration, and notification options once.

## Instance settings

Instance settings are the runtime environment and update policy shared by all accounts under the same installation folder. They are not the OneDragon content of any one account.

| Setting                               | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Instance name**                     | Used to distinguish multiple instances of the same script type in AUTO-MAS.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **BetterGI installation folder**      | Must be the folder containing `BetterGI.exe`; this is checked on save. If no folder is configured, the account page prompts you to choose one first.                                                                                                                                                                                                                                                                                                                                                                  |
| **BetterGI program updates**          | Off by default. When enabled, MAS checks for, downloads, verifies, and installs official BetterGI updates through the official installer before each automatic proxy run; ordinary failures keep the current installation. You can choose the Stable or Beta channel; Beta corresponds to BetterGI's upstream alpha builds. When enabled, you can enter a MirrorChyan CDK. Leave it empty to use the global CDK first, or GitHub if none is set.                                                                      |
| **Game controller**                   | Only **PC - foreground** is currently available. **PC - Cloud Genshin** and **PC - desktop clone** are placeholders in the dropdown for features that are not yet available; they are not working features you can use today. These game controller options are separate from AUTO-MAS's Desktop Sessions and Local multi-user RDP execution sessions; see Desktop session above.                                                                                                                                     |
| **Close the game after tasks finish** | On by default. Closes the Genshin client after each account's OneDragon run finishes; in a sequential multi-account run, the next account starts only after the previous one is cleaned up. A failure to close the game displays a notice but does not erase already saved task results.                                                                                                                                                                                                                              |
| **Manage game updates**               | Off by default. When enabled, before each account starts its tasks MAS attempts to apply official incremental updates and updates installed voice packs together. Only the official (CN) and global clients are supported, not the Bilibili client. When no delta package is available or the channel cannot be identified, MAS keeps the old client or hands over to the official launcher rather than forcing a full update. If an update is confirmed necessary but fails, that account's current task is aborted. |

### How accounts switch and run

The **account switching method** is an instance-level setting:

- **MAS (direct control)** is the default for new instances. MAS launches the game client itself and operates the login screen with OCR, mouse, and keyboard input. It supports only official (CN) and Bilibili clients on Windows and is calibrated for 16:9; other aspect ratios may not work. For the official (CN) server, entering a password uses account-and-password login; leaving the password empty matches the phone number or email in saved login entries, which requires a previous login, and third-party login accounts usually have to provide a password. For the Bilibili server, enter the Bilibili username or nickname to match an existing login entry; this does not use typed account credentials.
- **BGI (BetterGI script)** delegates switching to BetterGI's account-switching script. International servers must use this method. It uses the **Account UID**: if the UID detected before switching already matches, no switch is performed. For the official (CN) server, a password uses account-and-password recognition; leaving it empty uses the dropdown list. The Bilibili server uses its own dedicated matching method.

Leaving **Account** empty on the account page means no account switch is performed and the subsequent tasks continue directly. Once an account is filled in, a failed or timed-out switch aborts that account's remaining tasks for the run rather than continuing with an unconfirmed account. Existing instances created before the upgrade that never saved a switching method keep the old BGI behavior; only new instances default to MAS.

### Run limits

| Setting                         | Default     | What it actually means                                                                                                                                                   |
| ------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Total per-account run limit** | 120 minutes | The overall limit including launch, waiting, account switching, and all retries. Continuous log output does not extend it. Supports 1–9999 minutes.                      |
| **Runs per day**                | 0           | Counted per account, not once for the whole instance per day. The default 0 means unlimited; once the limit is reached, that account is skipped for the rest of the day. |
| **Retry limit**                 | 3           | This is the **total number of attempts**. The default allows at most 3 rounds, not 3 additional retries after the first attempt. The minimum is 1.                       |
| **Run timeout**                 | 10 minutes  | An idle timeout based on how long the log has produced no new output, not total run time. New log output restarts the timer.                                             |

BetterGI no longer has a separate elevation toggle: **the child process inherits AUTO-MAS's permissions**. To run BetterGI or the game with administrator rights, start AUTO-MAS itself as administrator; a non-elevated AUTO-MAS may be unable to take over or terminate an elevated process it launched.

If the Toolbox provides the **OBS Failure Replay** service, an instance-level toggle with the same name appears under Run configuration. It is off by default and requires OBS Failure Replay to be configured and enabled in the Toolbox first. When enabled, a replay is saved and attached to the failure history only when an account under this instance **ultimately fails**. It is not saved on success, manual stop, or when the OBS conditions are not met. An unavailable replay does not affect task results.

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
| **Shared configuration**      | One copy maintained jointly by all Shared accounts under the same instance | Multiple accounts that usually run the same tasks and should all change when you edit once                                                       | Task fields in the instance's shared section; copies in `data/{脚本ID}/Default/`               |
| **Independent configuration** | One copy per account; the default source                                   | Most single-account setups, or accounts with different tasks                                                                                     | Task fields in the account's own configuration; copies in `data/{脚本ID}/{用户ID}/`            |
| **Native**                    | BetterGI itself                                                            | An existing, already-maintained OneDragon configuration, with MAS responsible only for scheduling, account switching, and other surrounding work | Original configuration files in the BetterGI installation folder; does not use MAS task copies |

The first two are collectively called **MAS-managed configurations**. They share the queue, team, and advanced strategy editors inside MAS. Native hides those editors and keeps only the native OneDragon name selector and the **Configure BetterGI** button. Native has no MAS task configuration that can be copied, and MAS does not automatically write task content back into a native configuration.

#### What Shared configuration shares

- **Shared:** the OneDragon queue and order, task settings, team table, advanced strategies, combat defaults used for temporary overrides, the plan, custom config group copies, and account-level task copies for Domains and Stygian Onslaught (such as the Training Plan and purchased items). Shared accounts use the same configuration copies.
- **Still per account:** the game account and password, UID, server, per-account client path, notification options, run status and history, and the cumulative successful reward-claim count for world boss hunting. A's count is never charged to B.
- A shared account shows at the top how many accounts currently use the shared configuration. Edits here affect **all** shared accounts. If one account needs to differ, switch it to Independent configuration or Native.

#### Where Independent/Shared configuration is actually written

The first time an account uses Independent configuration, MAS creates its copy from **its own built-in template** and does not read a same-named `默认配置` (Default Configuration) in BetterGI as the template. Shared configuration is seeded from the account that first initializes the shared side. Your existing configuration in BetterGI's native interface is preserved, but MAS does not use it as the data source for managed tasks.

At run time, MAS temporarily materializes the effective configuration into a dedicated BetterGI slot and cleans it up afterwards. Shared mode displays that slot as `MAS共享配置` ("MAS Shared Configuration"), but the underlying physical filename may still be `MAS独立配置.json`. This is an internal name; you do not need to create or edit it by hand. Always edit tasks in AUTO-MAS. Force-killing the process or a power loss may leave temporary slots or global overrides behind, so do not manually interfere with these files before a normal finish.

> **Scope of isolation:** Shared and Independent isolate the configurations stored by MAS. Multiple accounts still share one BetterGI installation and its global configuration, which MAS temporarily applies before execution and restores afterwards. Therefore, do not run multiple accounts or another BetterGI task against the same installation at once in the regular main session. To run across Windows sessions, use AUTO-MAS's Desktop Sessions or Local multi-user RDP execution sessions and follow the support conditions above. Do not manually edit BetterGI's global settings during a run either; terminating the process forcibly does not guarantee that temporary changes have been restored.

#### What happens when you switch to another source

- **Switch to Shared configuration:** if the shared side has never been initialized, it is created from the current account's task configuration. Once the shared side has been initialized, another account switching to it simply joins that shared configuration and does not merge its own independent content into it.
- **Switch back to Independent configuration:** you return to the independent content previously kept for this account. New edits made while using Shared are not brought back automatically; missing copy files may be filled in from the shared side.
- Therefore, **switching the source only decides which copy to use next**. To push the complete current copy to the other side, use the explicit copy button below.

### Add to shared configuration / Add to independent configuration

The direction of the button at the top of the account page depends on the current source:

- When the account uses Independent configuration, it shows **Add to shared configuration**. This copies the account's current task configuration to the instance's shared side; every shared account will then run with that copy.
- When the account uses Shared configuration, it shows **Add to independent configuration**. This copies the shared task configuration to the current account's independent side. The account remains on the Shared source after copying; you must switch back to **Independent configuration** manually to use it.
- Native does not have this button.

The copy overwrites same-named task fields and same-named copy files on the target side but keeps files that exist only on the target; the source side is not deleted. Account-private data is not migrated with the copy, and the independent side's cumulative boss reward-claim count is preserved. Before overwriting, a restore backup is saved for the side being overwritten and can be found under **Config restore**. Because the operation may affect every shared account, the page asks for confirmation first.

### Config restore and backups

**Config restore**, to the right of the **Task configuration** heading on the account page, lets you view backups and restore them manually. **It does not roll back automatically when a task fails**; the snapshot taken before an automatic run is there for recovery, not automatic undo.

| Backup scope                              | Who is affected by restoring it                                                                                                                                                                                  |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A MAS backup of Shared configuration      | Every account using Shared configuration. The preview states this explicitly.                                                                                                                                    |
| A MAS backup of Independent configuration | Only the current account.                                                                                                                                                                                        |
| A BetterGI native backup                  | This BetterGI installation. It contains the global `User/config.json` and native OneDragon files; restoring writes to the real installation folder and may affect other users or instances of that installation. |

When a source-tagged MAS backup is restored across sources, the account is switched back to the Shared or Independent source recorded in the backup before its fields and copies are restored; an account currently on Native likewise leaves Native. Older backups without a source tag do not switch the source automatically. Native backups should not be treated as private copies of a single MAS account.

## Task configuration

This section applies to Shared configuration and Independent configuration.

### Page layout and top quick settings

From top to bottom, the account page contains: Basic information (including Game client and Configuration source) → Task configuration (quick items above, left and right columns below) → Team configuration → Script hooks → Notifications. **Configure BetterGI** appears only in Native mode.

At the top of Task configuration:

- **OneDragon name:** a read-only label under MAS-managed modes, displaying `MAS共享配置` ("MAS Shared Configuration") or `MAS独立配置` ("MAS Independent Configuration"). You can no longer select a real BetterGI OneDragon configuration as the base.
- **Reward pickup party:** a shortcut for the party used to collect rewards in this run. Leave it empty to keep the existing reward pickup party.
- **General combat party:** the in-game party name used as the fallback for all combat tasks. Leave it empty to keep BetterGI's existing setting. If a task in the right column has an explicit party, or Team configuration below matches a party to a scene, that more specific setting wins.
- **General battle strategy:** the auto-battle strategy used as the fallback for all combat tasks. Leaving it empty is equivalent to BetterGI's built-in `根据队伍自动选择` ("Auto-select based on party"). Available strategies come from `.txt` and `.json` files under `{RootPath}/User/AutoFight/` (including subdirectories), displayed as relative paths without extensions; if both formats share a name, `.json` wins. The list is rescanned from the actual files each time it opens, so adding or removing a script does not require changing the MAS program.
- **Advanced strategy settings:** centrally manages AutoFight's advanced parameters; it is not where you choose the combat script. See below for details.

Under MAS-managed modes, these values and the task settings in the right column save automatically after editing; there is no separate **Save task** button to click. If saving fails, MAS displays a notice and keeps your current draft; changing rows or leaving the page also attempts to save first. If a save failure is reported, stay on the page and retry rather than assuming the edit has taken effect.

### OneDragon queue

The left column lists the items to execute in this OneDragon run and their order; the right column shows the detailed settings for the selected row. New accounts start with 8 built-in rows in this order:

1. Collect mail
2. Claim Serenitea Pot rewards
3. Resin synthesis
4. Auto Stygian Onslaught
5. Auto Ley Line Outcrop
6. Auto world boss hunting
7. Auto Domain
8. Claim daily rewards

This is only the initial arrangement, not a fixed version order. Drag the handle at the start of a row to change the order. MAS arranges the combat tasks and custom items it can take over in queue order; routine items such as Collect mail, Claim Serenitea Pot rewards, Resin synthesis, and Claim daily rewards are still handled by BetterGI's native OneDragon.

#### Items you can add to the queue

After you click **Add config group**, you can choose from the following tabs:

| Type             | Source and meaning                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Config group** | Existing BetterGI user config groups, plus built-in groups currently in the queue. Internal groups generated temporarily at run time, such as `MAS-*` and `MAS切换账号` (MAS Account Switch), are not listed.       |
| **JavaScript**   | Available JavaScript scripts under BetterGI's `User/JsScript`. The script itself must provide a valid entry point and manifest.                                                                                     |
| **Recording**    | Keyboard/mouse recordings under BetterGI's `User/KeyMouseScript`.                                                                                                                                                   |
| **Pathing**      | Path files under `User/AutoPathing`, browsed by folder and selectable in bulk. What players call open-world farming is usually these route tasks, or routes put together as Pathing projects inside a config group. |

Adding an item only adds a reference to the queue; it does not copy or modify the original script, recording, or route files. The edit box also accepts names separated by semicolons. If you need a brand-new custom config group, use **New custom group** above the queue. It creates a real blank config group and adds it to the queue, rather than just adding a fake row.

#### Enabling, ordering, aliases, and removal

- The **capsule toggle** on the right of each row controls whether that row takes part in this OneDragon run. Turning it off keeps the row and its settings, and you can turn it back on at any time. For the four built-in combat groups, the on/off state is also recorded in that row's own execution plan, so multiple instances with the same name can be enabled, disabled, and configured separately.
- Use the **drag handle at the start of the row** to change execution order.
- **Ctrl-click** selects rows individually; **Shift-click** selects a contiguous range. With two or more rows selected, a batch bar appears for enabling, disabling, or removing them.
- **Rename** changes the display alias in MAS (the config group name and name note); it does not rename BetterGI's real config group or script file. The name part of a built-in group is locked, so only its note can change.
- **Save as a new config group** and **Copy the same config group** both only append another reference row, used to make the same-named task appear multiple times or be configured separately. They **do not deep-copy the underlying config group JSON or script parameters**. If you truly need independent content, create a new custom config group and configure it separately.
- **Remove** only takes the row out of MAS orchestration; it does not delete the underlying BetterGI config group, script, or route file. To stop a task only temporarily, use the capsule toggle instead. Once the last instance of a built-in group is removed, the current add entry no longer offers that built-in item.

### Task settings for built-in groups

Select a row to edit the current instance's settings in the right column. Groups without individual settings display an empty state. When the pane is narrow, click **Zoom**; the dialog and inline editor share the same draft. The common settings are summarized below; the current page and its question-mark tooltips are authoritative for individual options.

| Built-in group                  | Common settings and notes                                                                                                                                                                                                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Collect mail**                | No adjustable specialization fields; collects mail.                                                                                                                                                                                                                                                                                   |
| **Resin synthesis**             | Crafting bench region and how much Original Resin to keep after crafting.                                                                                                                                                                                                                                                             |
| **Claim daily rewards**         | Region of the Adventurers' Guild where rewards are claimed; you can switch to a designated Companionship EXP party before claiming.                                                                                                                                                                                                   |
| **Auto world boss hunting**     | Choose a boss, party switch, boss-specific battle strategy, and reward recognition. Choose either **farm until Original Resin is exhausted** or **specify the number of runs**; the latter lets you set the run count, whether to replenish with Transient/Fragile Resin, and the cumulative successful reward-claim cap.             |
| **Auto Ley Line Outcrop**       | Resin exhaustion mode, run count, and whether to use Fragile or Transient Resin. Choose either Daily Ley Line Outcrop or Weekly Ley Line Outcrop: the daily mode sets one party, strategy, region, and type, while the weekly mode has a default row plus separate settings for Monday through Sunday, with execution ticked per day. |
| **Auto Domain**                 | Whether to salvage artifacts and the highest rarity to salvage, reward recognition, Training Plan, resin exhaustion or specified counts for each resin type. Choose either Daily Domain or Weekly Domain; the weekly table sets party, strategy, domain, reward tier, and execution for the default row and Monday through Sunday.    |
| **Auto Stygian Onslaught**      | Battlefield, party, strategy, and whether to salvage artifacts; farm until Resin is exhausted or specify counts of Original, Condensed, Transient, and Fragile Resin. Empty party and strategy fields fall back to the general values at the top.                                                                                     |
| **Claim Serenitea Pot rewards** | Entry method (map teleport or Serenitea Pot gadget), plus Realm Depot purchase day and items; see below.                                                                                                                                                                                                                              |

A few rules that are easy to confuse:

- The general party and strategy at the top are **quick fallbacks**. The dedicated party and strategy fields in the right column of the four combat groups are more specific. In **Auto Stygian Onslaught**, leaving the right-column fields empty falls back to the general values at the top; other tasks follow the same direction of task-specific > general > native default.
- Daily Domain / Weekly Domain and Daily Ley Line Outcrop / Weekly Ley Line Outcrop are pairs of mutually exclusive modes, not things that run together. Empty fields in a weekly table fall back to that table's default row or task-level default settings; if execution is not ticked for the day, that day's Ley Line Outcrop does not run.
- The **cumulative successful reward-claim cap for Auto world boss hunting** works only in the **specify the number of runs** mode. A cap of `0` means unlimited; a positive value counts the current account's successful reward claims across runs, not attempts or Resin spent. Once the cap is reached, that boss step is skipped and noted in the step table; if the remaining quota is smaller than the planned run count, only the remaining number of runs is executed for this round. Later tasks for the account can still continue. The same settings area shows the current total and a **Clear total** button; clearing resets only this queue instance's count and does not change the cap or other instances. This count is separate from BetterGI's own cumulative field and is not shared between shared accounts.
- The **Training Plan** under Auto Domain is used only when the domain is set to select a domain according to the Training Guide. This page enables automatic calculation of today's run count by default and defaults to moderate farming: future talent-based synthesis income is counted toward the budget, with a default reserve of 7% adjustable from 0% to 20%, so it farms less now but may require more later. Full farming does not rely on that income and uses a 0% reserve. By default, the progression inventory is updated from reward results to adjust the run count dynamically; a recognition failure ends the task by default, and you can instead let it continue with a fixed budget. Low Adventure Rank adaptation and detailed diagnostics are off by default. Diagnostics write OCR raw text, match results, and screenshots to `User/Diagnostics`, so turn them on only while troubleshooting. These are more advanced planning features; for a first setup, keep the defaults and adjust them only after confirming the prerequisite settings are correct.
- **Serenitea Pot purchases** affect only spending at the Realm Depot; Companionship EXP and Realm Currency are still collected as usual. The purchase day is a single choice: `每天重复` (Daily), or `星期一` through `星期日` (Monday through Sunday). Items are multi-select: Fabric (`布匹`), Transient Resin (`须臾树脂`), Hero's Wit (`大英雄的经验`), Wanderer's Advice (`流浪者的经验`), Mystic Enhancement Ore (`精锻用魔矿`), Mora (`摩拉`), Sanctifying Essence (`祝圣精华`), and Sanctifying Unction (`祝圣油膏`). **Selecting no items means no purchase.** The day rolls over at 04:00 game server time; confirm the day and items before spending Realm Currency. If a legacy configuration contains items but no purchase day, the page warns that it currently makes no purchase and asks you to explicitly choose **Restore daily purchases** or **Do not buy**; it will not silently switch you to daily spending.

### Custom config groups, projects, pathing movement, and group combat

When you select a custom row of the config group type, the right column is organized into tabs: **Group projects**, **Advanced Battle Strategy**, and, when applicable, **Pathing movement**.

#### Group projects

A config group can contain three kinds of projects in sequence: **Javascript**, **Pathing** (map tracking), and **KeyMouse** (keyboard/mouse recording). Click **Add scripts** to add several by source. Project rows can be dragged to reorder, the checkbox on each row controls whether that project itself is enabled, and you can select several to remove or clear. Double-click a project to open its configuration and README:

- If the script author declared settings for a JavaScript project, the corresponding form is shown. You are editing script parameters here, not source code, and not arbitrary parameters the author did not expose.
- If a README is present, it can be read on the **README** tab.
- Project order and queue row order are two separate levels: the queue decides when each config group runs, and project order decides which project runs first inside that group.

The first time you edit group-level settings for a JavaScript, Pathing, or Recording item, MAS creates an editable copy for the current configuration source. It does not directly overwrite BetterGI's original script or path files.

#### Pathing movement

This is **a custom config group's own group-level pathing settings**, not the global map-tracking settings. It applies only to projects that actually enter the map-tracking executor: Pathing projects use it directly, while a JavaScript project uses it only if the script itself calls map tracking or reaches it through a group-level entry such as the default combat workflow. This page does not change script logic. A group shares one copy, so two routes in the same group cannot have separate settings here.

**Use this group's movement config** in the right column is the master switch. **Turning it off does not stop movement**; it makes the whole group use BetterGI's global map-tracking conditions instead. Group team selection, movement parameters, and group combat values go dormant but are retained. The available settings fall roughly into these groups:

- **Movement assistance:** auto pickup, auto sprint, automatic skipping of unexpected dialogue, the interval for automatic gadget use, and low-HP recovery at any waypoint / only at teleport waypoints / never.
- **Team and avatar slots:** use the native default, follow the general combat party, use a specified party, or keep the current party; primary walking slot, support slot, support skill interval and hold toggle, and whether to visit a Statue of the Seven before switching parties.
- **Automatic movement:** Precise approach (suited to gathering, slowing between nodes) or Continuous movement (suited to farming routes); movement-skill avatar and frame interval, movement-skill distance, approach stop distance, switching to a walker on approach, and character-specific options such as Mavuika's jump-fly and disabling sprint. The page shows only fields meaningful for the current movement-skill avatar; hidden values are preserved.

Character- and route-related options affect actual movement and skill use. Do not change a wide range of values without reading their descriptions; when unsure, leave the master switch off and use the global settings. Changes on this page take effect only after they are saved successfully and the task is run again.

#### Group-level Advanced Battle Strategy

The adjacent **Advanced Battle Strategy** tab manages the group-level settings **for this custom config group** when it uses normal AutoFight internally, such as the strategy name, automatic combat-end detection, post-combat pickup, and timeouts. It is not a case of "off disables combat": turning off **Use group-level combat config** only falls back to the global auto-combat settings. Turning it on automatically enables the group's movement config. It applies only to Pathing or scripts that actually trigger normal AutoFight; keyboard/mouse recordings and similar projects are not affected. Some fields also distinguish TXT from JSON battle scripts.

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

Click **Advanced strategy settings** at the top to open the manager. The first entry is always the fixed identifier `默认高级策略` ("Default advanced strategy"); it cannot be renamed or deleted, but its parameters can be edited. You can create, copy, rename, and delete other named strategies; names can be up to 40 characters. Deleting a strategy that is in use warns how many teams are affected; those teams then fall back to the default advanced strategy. An empty `默认高级策略` means no additional overrides; once you set explicit parameters on it, they apply to the default team and to every team that leaves its strategy empty or falls back because its reference is invalid.

Each strategy is divided into scopes: General, Domain, Ley line blossom, Boss, Stygian Onslaught, and Custom configuration group. Here "General" is not written unconditionally to every task: each field lists the tasks it applies to and is projected only to the combat types that consume it. Task-specific tabs keep only extra fields that are not suitable for the shared projection. Fields left unset or marked as inherited continue to use the original task or group configuration. Only explicitly overridden fields take effect: for built-in combat they are applied temporarily at run time and restored at the end of the stage or cleanup; for custom config groups they are written only to that run's execution copy. Neither case requires you to edit BetterGI's native AutoFight files manually.

### Three common ways to use them

- **You only want to change the combat script:** select a `.txt` or `.json` strategy under the general, task, or team strategy setting. You do not need to create an advanced strategy.
- **One team needs its own AutoFight tuning:** create a named strategy in **Advanced strategy settings**, then select it in the **Advanced strategy** column of that team's row. It is applied to the applicable task scopes only when the team actually fights; the default team always uses the default advanced strategy.
- **You want all built-in combat to share some tuning:** open the **Advanced Battle Strategy** tab in the right column of any of the four combat groups, enable **Enable shared combat defaults**, and fill in the applicable shared options. It is off by default; when off, native auto-combat settings are not overridden. It targets only built-in combat phases that actually run and does not force the tuning onto custom routes that inherit native behavior. Explicit overrides in an advanced strategy layer on top of, and take precedence over, the shared defaults, including any parameters you enter for the default advanced strategy. Tuning specific to a custom config group is configured separately on its own **Advanced Battle Strategy** tab.

These advanced options are aimed at users familiar with AutoFight. Most ordinary tasks are fine with the default or inherited values. Incorrect combat-end detection, targeting, or shield/healing assistance can make combat behave unusually; if so, first restore inheritance or the default and retry.

## Notifications, statistics, and troubleshooting

Notification channels and the account notification master switch are still managed by the usual AUTO-MAS notification settings. The BetterGI specialization adds the following display and diagnostic options:

| Option                      | Default        | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Collect node details**    | Summary        | Located in Basic information. Controls how key moments appear in the task report: Off does not collect node details; List shows each one with its time on its own line; Summary groups them by succeeded/failed/skipped. When the notification master switch is off, this dropdown keeps showing its current value but cannot be edited.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Drop statistics**         | On             | Uses BetterGI's **reward recognition**. Currently the specialization forces reward recognition on for Auto Domain and Auto world boss hunting. It parses each round's reward-recognition result, accumulates item counts across rounds, writes them to history, and summarizes them in the statistics notification. Reward recognition is OCR of the game screen, so it can miss items or return an empty result; it never invents numbers in that case. It is also not the same switch as **update progression inventory from reward claims** in the Training Plan. To stop the specialization from changing reward recognition, turn off Drop statistics here first.                                                                                                                                                                                                  |
| **Error screenshots**       | Save only      | When an explicit error is logged or an execution step fails, MAS makes a best-effort capture of the **Genshin window's client area** without reading desktop pixels. It therefore skips capture when the window is occluded or the image cannot be confirmed, and a capture failure never affects the task outcome. At most 4 screenshots are attempted and kept per account per run. Save only writes to local `debug/bgi-task-errors`; Save and push also attaches screenshots to the final proxy-result notification, depending on whether the notification channel supports images. Screenshots may contain in-game information; use Save only or Off if you do not want them shared externally.                                                                                                                                                                    |
| **Open-world route report** | Follow general | Affects only the dedicated report nodes for world-map route tasks. Follow general keeps the existing step table. Off hides route nodes and produces no route section, but failures still count toward the real outcome. Brief summarizes successful/attempted routes by mutually exclusive material category and notes partial completion, unconfirmed results, or skips. Detailed lists each route's category, route name, status, duration, and reason. Brief and Detailed output a dedicated route section instead of repeating those nodes in the general step table. The route section is independent of Collect node details: even when the latter is Off, routes are still output according to the mode selected here. Ordinary warning-level "map tracking did not finish" is no longer treated as success. Screenshots remain controlled by Error screenshots. |

In addition, an account's run history now keeps results for runs where the daily tasks finished but closing the game failed. OBS Failure Replay is an OBS capability and error screenshots are a specialization diagnostic; neither substitutes for the other. For the cumulative world boss reward-claim count, notification options, and backup scopes, see their respective sections above.

## FAQ

### In Independent mode, do I still need to open BetterGI and edit `MAS独立配置`?

No. The queue, tasks, teams, and advanced strategies for Shared and Independent are all edited in MAS, and **Configure BetterGI** does not appear in either mode. The MAS slot at run time is a temporary materialized result, not a draft for you to edit. BetterGI's native interface is only for Native configuration and for the initial environment setup such as login and game paths.

### Why does changing a configuration in BetterGI's native interface not change it in MAS?

Shared and Independent are based on MAS's own templates or copies and no longer read your original native OneDragon configuration. Edits in the native interface only matter for Native configuration (or when BetterGI is running by itself). To keep managing the account with MAS, edit it on the account page. If you want BetterGI to maintain the whole configuration, switch the source to Native and select the corresponding OneDragon name.

### Switching between Shared and Independent seems to change my configuration. Did I lose it?

They are intentionally separate copies. Switching to the other source does not merge automatically; use **Add to shared configuration / Add to independent configuration** to copy explicitly. The original side is retained. Shared edits affect every shared account, so before placing tasks, teams, or advanced strategies into Shared, confirm that those accounts really can use them together. Private settings such as notifications stay per account and are not shared along with tasks. If something was overwritten by mistake, check the backups with the relevant scope under **Config restore**.

### Why do several accounts show Shared, yet have different cumulative boss reward-claim counts?

This is intentional. Tasks and teams are shared, while successful boss reward claims are still recorded per account so that one account does not use up another account's quota. Clearing the count also clears only the current account's count.

### Do I need to save again after editing a task? What if saving fails?

Task fields under MAS management submit automatically; there is no whole-page **Save task** button. A failed save displays a clear notice and keeps your draft, and switching groups or leaving the page also attempts to persist first. If saving still fails before you leave, you can choose **Stay and retry** or confirm **Discard unsaved changes and leave**. Do not try to "force it to apply" by switching rows repeatedly.

### To stop using a task temporarily, what is the difference between turning its switch off and removing it?

Turning the capsule off only skips that row for this run; the row, its settings, and other instances remain and can be turned back on at any time. Removing deletes the reference from the queue without deleting BetterGI's underlying files. Once the last instance of a built-in group is removed, the current add entry no longer offers that built-in item either. Prefer turning it off when you only want to pause it.

### I changed Team configuration but the party I chose is not being used. How do I troubleshoot it?

Check in this order: whether the Team configuration master switch is on; whether the team row is enabled; whether you entered a real in-game party name exactly as it appears; whether the matched scenes cover the actual target of this run (Auto Stygian Onslaught does not support scene-based team selection); and whether several teams matched at once and one was chosen randomly. If the team needs its own advanced strategy, also verify that the advanced strategy reference is valid. Leaving it empty or pointing to an invalid reference falls back to the default advanced strategy.

### Why does the battle strategy dropdown contain an option I never created? Why is my script missing from it?

`根据队伍自动选择` ("Auto-select based on party") is the built-in BetterGI default, not a file created by MAS. All other options come in real time from `.txt` and `.json` files under `{RootPath}/User/AutoFight` (subdirectories are supported), shown as relative paths without extensions. Make sure the path is correct, the files are readable, and they are in a strategy format supported by BetterGI. If you place both a `.txt` and a `.json` with the same name, only one option is shown and `.json` takes precedence.

### Why is there no screenshot when an error occurs, or no image in the notification?

Confirm that the account's **Error screenshots** is not Off. Save only writes locally and never pushes; Save and push still depends on whether the channel displays images. Capture is attempted only when error signals or a failed cleanup are recognized, so ordinary warnings do not necessarily trigger it. At most the configured number of screenshots is kept per account per run, and the capture is skipped by design when the window is occluded, the image is solid color, or the picture cannot be confirmed. A failed capture does not change task results; for troubleshooting, check the run log and the task report together.

### Can I run several accounts at once after enabling Shared configuration?

Sharing configuration does not by itself provide concurrency. It only shares configuration; it does not duplicate the BetterGI installation or make multiple processes safe to use the same global configuration. In the main session, accounts under the same installation must still run sequentially. To run in Desktop Sessions or Local multi-user RDP, use AUTO-MAS's execution-session features as described in the [Desktop Session compatibility table](/en/docs/script-guide/#desktop-session). With any session mode, operating manually at the same time or force-killing a running MAS/BGI process may cause configuration cross-writes or leave temporary changes behind.
