# Execution Sessions

Execution Sessions run supported PC games and managed scripts on a separate Windows desktop. You can watch the game in the preview window and keep using the mouse and keyboard on your main desktop. This feature is still experimental—if you run into any bugs, feel free to contact the developers!

## Session modes and switching

Go to **Settings → Function → Execution sessions** to switch between two session modes:

- **Desktop Sessions**: runs in an isolated Windows child session under your current Windows account without creating another Windows account.
- **Local multi-user RDP**: runs under other local Windows accounts as separate RDP channels, supporting multiple channel users.

::: danger Note
**The two modes are mutually exclusive and cannot be switched or operated from the remote web interface.**
:::

Before switching modes, disconnect all active sessions in the current mode and turn off its system switch:

- From **Desktop Sessions** to **Local multi-user RDP**: click **Turn off Windows child sessions** when prompted and wait for verification before switching.
- From **Local multi-user RDP** to **Desktop Sessions**: if AUTO-MAS deployed the RDP component, click **Uninstall RDP** when prompted to restore native Windows settings before switching. If another app manages RDP, follow that app's uninstall instructions first.

Switching modes does not change your saved managed script or queue settings. During regular runs, if a saved target still exists but belongs to the other session mode, that run falls back to the main desktop without modifying the saved configuration. If a saved local multi-user channel no longer exists, the run fails instead of falling back.

## Configure where tasks run

In a managed script's editor under **Execution session**, choose the script's default target (**Main session**, **Desktop Sessions**, or a specific **local multi-user channel**). Direct runs of that script and queue items set to **Follow script setting** use this default.

In a **Scheduler queue**, each row has its own **Execution session** selector. It defaults to **Follow script setting** and can be overridden per row. Native script configuration and view modes always open on the main desktop.

The selector keeps saved targets visible and annotates each option with its current status:

| Label | Meaning |
| --- | --- |
| Checked at launch | Listed as a candidate; actual accounts, devices, and plugin support are verified when starting. |
| Not in the current session mode | The target belongs to the other session mode; regular runs fall back to the main desktop. |
| Not supported by this platform or script setup | The current platform or the script's controller, launch method, or permissions do not support this session. |
| Temporarily unavailable | The plugin or target channel is currently unavailable. |

Run emulator games and their managed scripts in the main session. See the [Desktop Session compatibility table](/en/docs/script-guide/#desktop-session) for per-script requirements.

## Desktop Sessions

![Desktop Session execution session settings](/docs/img/advanced-features/exection-session-chind.png)

### Open a session and run tasks

1. Go to **Settings → Function → Execution sessions** and make sure **Session mode** is set to **Desktop Sessions**.
2. **Resolution** defaults to **1920 × 1080**; you can also choose **2560 × 1440** or **Match primary display**. Turn on **Minimize to tray** if you want the preview window to hide to the system tray when minimized.
3. Add managed scripts or queues to the temporary launch list.
4. Click **Start** on a row or **Open session and start tasks** at the bottom. To open an empty desktop, click **Open desktop session**. Temporary launches here do not change saved execution session settings on scripts or queues.
5. After the environment check passes, the first connection opens **Verify Windows password**. Choose a sign-in method and connect. [Environment check](#environment-check) · [Sign-in methods and connection](#authentication)
6. Use **Scheduler** in the main window to check progress or stop tasks. If **Confirm task dispatch** appears, verify where each queue or managed script will run: click **Confirm** to dispatch as listed, or **Run Desktop Session tasks only** to skip items listed under the main session.

If a scheduled queue or managed script is configured to auto-run in Desktop Sessions, complete the first sign-in under **Settings → Function → Execution sessions** beforehand.

The card also provides the **Desktop session** system switch (**Enable** / **Disable** Windows child sessions), **Clear saved sign-in method**, and **Sign out of session**.

### Preview window, control mode, and shutdown {#task-errors}

The preview window toolbar lets you switch control mode, adjust **Session volume**, and open **View session logs**. Check the control mode and save any open work before closing the preview:

- **MAS managed**: read-only preview; keyboard and mouse input are disabled. When tasks run, AUTO-MAS signs out as soon as the last task finishes. If MAS takes over an idle session, it signs out after one minute without a task. Exiting AUTO-MAS also signs out of the session and closes other programs in it.
- **Manual control**: keyboard and mouse input are enabled, and the session does not automatically sign out when tasks finish or go idle. Clicking **×** lets you choose **Close preview only (keep running in background)** or **Sign out of session** (or **Stop tasks and sign out** while tasks are running). Exiting AUTO-MAS only disconnects and leaves programs running.

| What you see | What to do |
| --- | --- |
| Managed script or queue is unsupported, or dropdown shows **Not supported by this platform or script setup** | Check the script's controller, launch method, and permissions. Move unsupported scripts to a separate queue for the main session. [Desktop Session compatibility table](/en/docs/script-guide/#desktop-session) |
| Task scope or conditions changed after preview | Queue items or session mode changed between preview and launch. Start again and reconfirm. |
| A queue or managed script no longer exists | Return to **Settings → Function → Execution sessions**, remove the stale entry, and select an existing queue or script. |
| A task could not be dispatched | Click **View session logs** and check entries around the time of the error, then check **Scheduler** to see whether it was dispatched. [Collect session logs](#collect-logs) |
| The preview stops responding, exits, disconnects, or reports that the child session changed | Reopen the session and check the previous run in **Scheduler** before retrying tasks. |
| Resolution differs from the connection settings | Close the session, recheck **Resolution** (recommended: **1920 × 1080**) in settings, and reopen it. |
| An existing Windows child session was detected | Check whether an app such as BetterGI opened it. Choose **Take over** to reuse it. When closing a taken-over session, **Disconnect only** stops MAS tasks and keeps other programs running. |
| The desktop session could not be closed | Check in **Scheduler** whether tasks have ended, review session logs, and retry. Save open work in other programs before choosing **Sign out of session**. |

## Local multi-user RDP {#local-rdp}

Local multi-user RDP runs tasks under other local Windows accounts through separate RDP channels. Under the default admin premise, workers for administrator channel accounts launch with highest privileges; standard accounts still run without elevation.

![Local multi-user RDP execution session settings](/docs/img/advanced-features/exection-session-local-rdp.png)

### Prepare the RDP environment

1. Go to **Settings → Function → Execution sessions**, and switch **Session mode** to **Local multi-user RDP**.
2. Check the **RDP components** status. The main installer no longer bundles the local RDP preview client or RDP Wrapper; on first use or after a version bump, the status shows **Not downloaded** or **Update required**. Click **Download components** (or **Update components**) and wait for download, checksum verification, and installation to finish (you can click **Cancel download** while in progress).
3. **Connection resolution** defaults to **1920 × 1080**; you can also choose **2560 × 1440** or **Match primary display**. This applies only to new RDP connections.
4. Review the **RDP environment** check list (click **Check again** to refresh). When native RDP is active, click **Enable RDP** to deploy the downloaded RDP Wrapper and restart Remote Desktop Services (existing remote sessions may disconnect).
5. If prompted to restart Windows, save your work, restart manually, and return here to click **Check again**.
6. If the check reports **The bundled INI does not cover this Windows version yet**, click **Get INI**: find the `.x64` section matching your Windows version (for example `10.0.xxxxx.xxxx`) on the page that opens, paste it into the dialog, click **Save INI** (merged with the component's INI), and then click **Enable RDP** again.

If another app already manages Remote Desktop Services, the check shows **Passed (managed by another app)**. Version compatibility is handled by that app, and AUTO-MAS will not overwrite or uninstall it.

To restore native Windows RDP settings, disconnect all channel previews and wait for all channels to become idle, then click **Uninstall RDP** (**available only when RDP was deployed by AUTO-MAS**). If enabling or uninstalling is interrupted, the page displays **RDP settings need recovery**; disconnect previews and close any desktop session, then click **Resume recovery** as administrator to restore from the transaction record.

### Add channel users and run tasks

1. Click **Scan local accounts** to view local Windows accounts and their status (current account, disabled, no Remote Desktop access, not an administrator, etc.).
2. Click **Add channel user**, choose **Existing account** or **New account**, and enter the username and Windows sign-in password.
3. If the new or selected account is not an administrator, a warning notes that some scripts may fail without administrator privileges; choose **Grant admin and add** (recommended) or **Add without admin (not recommended)**.
4. Under **RDP channels**, each channel supports:
   - **Connect**: establish the local RDP connection for that user.
   - **View**: open the preview window for that channel.
   - **Run task**: run a queue or managed script once on that channel without changing saved execution session settings. Every item in the selection must support this channel; if any item is unsupported, nothing is dispatched and nothing is rerouted to the main desktop.
   - **Sign out channel**: sign out that Windows user and close all programs in the session (wait for running and queued tasks to finish first).

Inside the local multi-user preview window, you can switch between **MAS managed (read-only)** and **Manual control** or click **Run task**. If a session is running in the background, open **View** before changing control mode. If the user was already signed in before connecting, switching to MAS managed prompts for confirmation because automatic sign-out will close all programs in that session.

::: info First-time use
Typically, the first time a game runs under another user channel, it will often treat it as a **new device sign-in** and require you to sign in manually once. Some games may also recompile shaders.

:::

When exiting AUTO-MAS, local multi-user tasks stop: MAS-managed sessions are signed out, while manually managed sessions **only disconnect** and leave programs running.

| What you see | What to do |
| --- | --- |
| **RDP components** shows **Not downloaded** or **Update required** | Click **Download components** or **Update components** to install the version required by this build before enabling RDP or connecting channels. |
| Downloading, verifying, or installing local RDP components fails | Check your network connection and retry. If installation fails, close processes using the preview host or RDP components and try again. If **Dev mode (locked)** is shown, a local developer override marker is active and blocks remote overwrites. |
| **The bundled INI does not cover this Windows version yet** | Click **Get INI**, paste the matching `.x64` section for your Windows version, save it, and click **Enable RDP** again. |
| **RDP settings need recovery** | Disconnect all RDP previews and close any desktop session, then click **Resume recovery** as administrator. If another app manages RDP or the transaction record needs manual review, verify on the machine first. |
| **Windows session logon failed (FreeRDP 0x00020014)** | Check the channel user's Windows password, Remote Desktop logon rights, and whether the account is disabled or locked. Also check Windows Security event 4625 in Event Viewer. |
| **Uninstall RDP** is unavailable | Confirm that RDP was deployed by AUTO-MAS, all channels are disconnected, and no recovery is pending. Externally managed components must be removed using their own uninstaller. |
| **Run task** reports an item cannot run on this channel | Check that every managed script in the queue supports isolated execution sessions, or remove unsupported items. [Desktop Session compatibility table](/en/docs/script-guide/#desktop-session) |

## Environment check failed {#environment-check}

In the Desktop Session window, check the entries under **System environment**. After addressing the reported problems, click **Check environment again** in the same window.

If **Try to repair environment** is available, review the proposed changes, click **Confirm repair**, and approve the Windows administrator prompt. The app can enable Windows child sessions or local Remote Desktop and start Remote Desktop Services. If that service is disabled, the app sets it to Manual and tries to start it. The changes are kept if the recheck passes. Enabling Remote Desktop may allow inbound RDP under your current firewall and network settings.

| Check result | What to do |
| --- | --- |
| Windows x64 or an interactive desktop is required | Sign in to Windows and open the x64 desktop app. If running from source, use x64 Python as well. |
| Windows child sessions are unavailable or Remote Desktop is disabled in local settings | Use **Try to repair environment** if available. If the button is missing, address the other failed checks first and check again. |
| Remote Desktop connections are disabled by Group Policy | On a work or school PC, ask the device administrator whether Remote Desktop is allowed. |
| Remote Desktop Services or Task Scheduler is stopped | Press `Win + R` and enter `services.msc`. Check **Remote Desktop Services** (`TermService`) or **Task Scheduler** (`Schedule`), and start the affected service. If it is missing, fails to start, or is managed by policy, give the service name and Windows error to the administrator. |
| Local RDP listener is missing or the port is invalid | Check **Windows Settings → System → Remote Desktop** and **Remote Desktop Services**. If the RDP port was changed, ask the administrator to check the port configuration. On Windows Home, you can still try to connect if the check only reports that no standard RDP listener was detected. |
| Remote Desktop Services is not using the native DLL | If you installed RDP Wrapper or modified Remote Desktop components, follow the tool's uninstall instructions to restore the original Windows configuration, then recheck. |
| Remote Desktop Services has no ServiceDll setting | Ask the device administrator to check the Remote Desktop Services configuration, then recheck. |
| Missing `termsrv.dll`, unverified file signature, or a Windows component fails to load | Open Command Prompt as administrator and run `DISM.exe /Online /Cleanup-image /Restorehealth`, then `sfc /scannow`. Restart Windows and recheck. [Microsoft's System File Checker instructions](https://support.microsoft.com/en-us/windows/experience/backup-recovery/using-system-file-checker-in-windows) |
| Windows PowerShell could not verify the signature | Check that the built-in **Windows PowerShell** opens. Contact the device administrator if policy blocks it. |
| Could not read the child-session setting or service status | Reopen AUTO-MAS from your signed-in Windows desktop and recheck. If it still fails, collect the session logs. [Collect session logs](#collect-logs) |

### If a repair needs a restart or checks still fail

If a repair requires a restart, eligible changes are kept while waiting for you to restart Windows manually and recheck.

- **Waiting for a restart**: save your work and choose **Start → Power → Restart** in Windows. Sign back in, open the desktop session, and rerun the checks. Reopening AUTO-MAS alone will not complete this step.
- **Checks still fail after restarting**: look up the remaining failures in the table above or [export logs](#collect-logs).
- To undo the repair, click **Undo repair** and approve the administrator prompt. Only settings changed by this repair and left untouched since then can be restored. If prompted, restart Windows and retry the undo.
- If the app cannot confirm that it restored the original settings, ask an administrator to check the settings listed in the repair dialog and include the full message in your report.

## Sign-in methods and Remote Desktop connection failures {#authentication}

Desktop Sessions support three sign-in methods in **Verify Windows password** (you can click **Clear saved sign-in method** in settings later to choose again):

- **Account password** (recommended): enter the actual password for your current Windows account, even if you normally sign in with a PIN, fingerprint, or face recognition.
- **Use Windows session credentials (CredSSP)**: reuses the password credentials of your current Windows session without storing your password. Enabling it for the first time requires administrator permission to allow credential delegation for loopback addresses (`localhost` and `127.0.0.1`) only. Sessions signed in with PIN-only or a blank password may fail to authenticate; switch back to account password if needed.
- **Connect without a password**: connects without entering a password, but prevents manually opening apps that require administrator privileges inside the session. If Windows restricts blank passwords, authentication may fail. **Setting an account password is strongly recommended**.

::: info About bugs caused by passwordless connections
Bugs caused by **passwordless connections** are generally not accepted by the developers. **Please set an account password!**
:::

If the saved credentials cannot be decrypted or belong to a different account, reconnect with the current account's password.

1. For a **local account**, use the local sign-in password. If you only set up a PIN, check whether the account has a password under **Windows Settings → Accounts → Sign-in options**.
2. For a **Microsoft account**, make sure the PC is online. If the app reports that Windows Hello-only sign-in is enabled, turn off that setting under **Windows Settings → Accounts → Sign-in options** and confirm you can sign in with a password before retrying. Contact the device administrator if the setting is managed. [Microsoft's Windows sign-in options](https://support.microsoft.com/en-us/accounts-billing/security/sign-in-options-in-windows)
3. If password verification, Remote Desktop authentication, or the Remote Desktop connection still fails, note the time, status, and substatus of **Windows Security event 4625** if shown. Otherwise, press `Win + R`, enter `eventvwr.msc`, and look for event **4625** at the same time under **Windows Logs → Security**. [Microsoft's event 4625 reference](https://learn.microsoft.com/windows/security/threat-protection/auditing/event-4625)

| Common status or substatus | What to do |
| --- | --- |
| `0xC000006A` (incorrect password) | Check the account password, keyboard layout, and letter case before re-entering it. |
| `0xC0000234` (account locked) | Stop retrying until the account is unlocked. For a work or school account, contact the administrator. |
| `0xC000015B` (required logon right missing) | Ask the administrator to check the account's Remote Desktop sign-in permissions. |

If sign-in succeeded but saving the sign-in method failed, you can continue the current connection and may need to choose again next time. If Windows Home reports a child-session compatibility issue, check credentials and Security event 4625 first; if authentication is not the cause, run tasks in the main session, try Local multi-user RDP, or consider manually upgrading to Windows Pro.

## Collect session logs {#collect-logs}

Even if the preview fails to open, go to **Settings → Advanced → Export a log archive** in the main window. The ZIP includes redacted application, execution session, and Runtime logs. Use **View session logs** to check timestamps locally. If the export skips files, mention the missing files in your report.

Include the AUTO-MAS version, Windows version and edition, session mode (Desktop Sessions or Local multi-user RDP), the full error, what you were doing, and when it happened. For dispatch failures, also include the managed script type, execution session setting, and queue completion action. Use `winver` to check your Windows version. Remove account names, local paths, and other private details before sharing.
