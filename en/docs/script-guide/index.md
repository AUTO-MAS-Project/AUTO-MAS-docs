# Managed Scripts

Find the game you play below, open its guide, and follow along.

Your game is not in the list? See [General Scheduling](/en/docs/script-guide/general). As long as the script can start running a task on startup and writes a log, AUTO-MAS can manage it.

## Desktop Session compatibility {#desktop-session}

Execution Sessions (Desktop Sessions / Local multi-user RDP) are an experimental feature for Windows x64 desktop builds and assume **AUTO-MAS runs as administrator by default** (only local development runs may be un-elevated). In Local multi-user RDP mode, workers for administrator channel accounts launch with highest privileges by default; standard accounts still run without elevation. The table reflects development commit `27b63dfde` and the matching plugin sources in the workspace. Run emulator games and their managed scripts in the main session.

Every managed script in a queue must meet the target session's conditions. When temporarily launching in **Desktop Sessions**, unsupported items can be confirmed for the main session or skipped. When temporarily launching in **Local multi-user RDP**, if any item is unsupported, nothing is dispatched and nothing is rerouted to the main desktop. See the [Execution Sessions guide](/en/docs/advanced-features/desktop-session) for startup and troubleshooting.

| Managed script                                                       | Desktop Sessions | Local multi-user RDP | Conditions and notes                                                                                                                                                                                                               |
| -------------------------------------------------------------------- | ---------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [MAA](/en/docs/script-guide/maa#desktop-session)                     | Unsupported      | Unsupported          | Run emulator tasks in the main session.                                                                                                                                                                                            |
| [MaaEnd](/en/docs/script-guide/maaend#desktop-session)               | Conditional      | Conditional          | Requires a configured install path and the `PC - Foreground` controller. Run emulator tasks in the main session.                                                                                                                   |
| SRC                                                                  | Unsupported      | Unsupported          | Run emulator tasks in the main session.                                                                                                                                                                                            |
| [M9A](/en/docs/script-guide/m9a#desktop-session)                     | Conditional      | Conditional          | Requires an imported project with a Win32 controller selected in the active run plan. Run the usual ADB configuration in the main session.                                                                                         |
| [MFW projects](/en/docs/script-guide/maafw#desktop-session)          | Conditional      | Conditional          | Requires an imported project with a Win32 controller selected in the active run plan. Run ADB and other controllers in the main session.                                                                                           |
| MSS                                                                  | Conditional      | Conditional          | Requires an imported project with a Win32 controller selected in the active run plan. Run ADB and other controllers in the main session.                                                                                           |
| [General scripts](/en/docs/script-guide/general#desktop-session)     | Unsupported      | Unsupported          | Only script adapter plugins currently support non-main execution sessions. Run general scripts in the main session.                                                                                                                |
| [ok-ww](/en/docs/script-guide/okww#desktop-session)                  | Supported        | Supported            | For the Wuthering Waves PC client.                                                                                                                                                                                                 |
| ok-nte                                                               | Supported        | Supported            | For the Neverness to Everness PC client.                                                                                                                                                                                           |
| ok-ap                                                                | Supported        | Unsupported          | For the Azur Promilia PC client. Currently supports Desktop Sessions only.                                                                                                                                                         |
| [March7thAssistant (M7A)](/en/docs/script-guide/hsr#desktop-session) | Supported        | Supported            | For the Honkai: Star Rail PC client. Do not enable March7th's built-in Desktop Twin at the same time.                                                                                                                              |
| [SRA](/en/docs/script-guide/hsr#desktop-session)                     | Conditional      | Conditional          | Requires `cli` mode with `sra-cli.exe` and no custom arguments. The target account must have a matching v4 plan with cloud game, retry on failure, start game, and post-task action all disabled (for an already-open local game). |
| [BetterGI](/en/docs/script-guide/bettergi#desktop-session)           | Supported        | Supported            | For the Genshin Impact PC client.                                                                                                                                                                                                  |
| Zenless Zone Zero One Dragon (ZZZ-OD)                                | Supported        | Supported            | For the Zenless Zone Zero PC client.                                                                                                                                                                                               |
| BAAH                                                                 | Unsupported      | Unsupported          | Run emulator tasks in the main session.                                                                                                                                                                                            |
| Whimbox                                                              | Supported        | Supported            | For the Infinity Nikki PC client.                                                                                                                                                                                                  |

## Guide Index

### [MAA](/en/docs/script-guide/maa)

Arknights - MaaAssistantArknights

- Supports all Annihilation and daily automation tasks
- Supports multi-account management for official and Bilibili servers
- Supports stage configuration through weekly plans

### [MaaEnd](/en/docs/script-guide/maaend)

Arknights: Endfield - MaaEnd Assistant

- Supports quick Protocol Space adjustments and automatic check-ins
- Supports PC and emulator control, with PC recommended
- Supports stage configuration through weekly plans, currently in beta

---

### [M9A](/en/docs/script-guide/m9a)

Reverse: 1999 - M9A

- Supports daily automation, event farming, automatic Artificial Somnambulism, and more
- Supports MuMu and LDPlayer emulators
- Added as an MFW script: the directory is recognised automatically, start / close game and official-server account switching are inserted for you

---

### [MFW Projects](/en/docs/script-guide/maafw)

Any MaaFramework project that ships an `interface.json`

- Runs the task queue straight from the interface without starting the project's own UI
- Runs on AUTO-MAS's own copy: the original directory is never touched and can be deleted after import; one project can back several managed scripts running at the same time
- Project updates from GitHub or MirrorChyan, automatically before or after a run

---

### [OK-WW](/en/docs/script-guide/okww)

Wuthering Waves - OK-WW

- Currently supports daily tasks and multi-account dailies
- AUTO-MAS can start and close the game for you
- Complex settings stay in OK-WW's own UI; AUTO-MAS only takes over the high-frequency ones
- Supports the official launcher only, not WeGame

---

### [HSR](/en/docs/script-guide/hsr)

Honkai: Star Rail - March7thAssistant (M7A) + StarRailAssistant (SRA)

- You can mix both scripts and decide which one handles which task
- Covers Trailblaze Power, reward collection, Divergent Universe, and Currency Wars
- Retries failed tasks automatically and will not break your existing script config

---

### [BetterGI](/en/docs/script-guide/bettergi)

Genshin Impact - BetterGI

- Shared, independent, and native configuration sources; shared tasks apply to multiple accounts at once
- Arrange tasks in three flows in MAS: Daily covers the eight built-in tasks in a fixed order, while Free supports custom config groups, JavaScript, recordings, and map tracking (Activity is reserved and currently skipped safely)
- Scene-based automatic team selection, advanced AutoFight strategies, and per-group pathing settings
- Game and BetterGI updates, two account-switching methods, error screenshots, route reports, and OBS failure replay

---

### [General Scheduling](/en/docs/script-guide/general)

For scripts that can run tasks on startup and print logs

- Supports most mainstream scripts, including March7thAssistant, SRC, zzzOD, and M9A
- Ready-made config templates you can use straight away
- Supports flexible custom managed-script configurations

---

### [March7thAssistant](/en/docs/script-guide/march7th)

Honkai: Star Rail - March7thAssistant

- Under development
- Can be used together with automatic login scripts

---

## Reading Recommendations

- **New users**: start with the [MAA guide](/en/docs/script-guide/maa) if you play Arknights
- **Wuthering Waves players**: read the [OK-WW guide](/en/docs/script-guide/okww)
- **Reverse: 1999 players**: read the [M9A guide](/en/docs/script-guide/m9a)
- **Other MaaFramework projects**: read the [MFW project guide](/en/docs/script-guide/maafw)
- **Honkai: Star Rail players**: read the [HSR guide](/en/docs/script-guide/hsr)
- **Genshin Impact players**: read the [BetterGI guide](/en/docs/script-guide/bettergi)
- **Other games**: read [General Scheduling](/en/docs/script-guide/general) and use an existing template
- **Advanced users**: learn the configuration management model in [General Scheduling](/en/docs/script-guide/general) and customize your scheduling plan
