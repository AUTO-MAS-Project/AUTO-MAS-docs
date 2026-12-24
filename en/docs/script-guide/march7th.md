---
title: March7thAssistant User Guide
description: Schedule March7thAssistant in AUTO-MAS
date: 2025-11-08
---

# March7thAssistant User Guide

## Schedule March7thAssistant in AUTO-MAS

### What is March7thAssistant?

March7thAssistant is a third-party tool for Honkai: Star Rail. It can handle repetitive tasks such as daily automation and Divergent Universe.

**For more information, see:**

<Box :items="[
{ name: 'March7thAssistant Website', link: 'https://m7a.top/#/', image: 'https://m7a.top/assets/screenshot/March7th.png', },
{ name: 'March7thAssistant GitHub', link: 'https://github.com/moesnow/March7thAssistant', image: { light: '/icons/github.svg', dark: '/icons/github-dark.svg', }, },]"/>

### Install March7thAssistant

1. Download the archive from <Pill name="March7thAssistant Website" image="https://m7a.top/assets/screenshot/March7th.png" link="https://m7a.top/#/"/>, <Pill name="March7thAssistant Repository" :image="{ light: '/icons/github.svg', dark: '/icons/github-dark.svg', }" link="https://github.com/moesnow/March7thAssistant/releases/"/>, or <Pill name="MirrorChyan" image="https://mirrorchyan.com/favicon.ico" link="https://mirrorchyan.com/zh/projects?scouce=AUTO-MAS-Web&rid=March7thAssistant&channel=stable"/>.
2. Extract the March7thAssistant archive to any folder.

::: warning Don't Unpack Into a Non-English Path
Keep March7thAssistant, and any other general script, out of folders with non-ASCII characters in the name, such as `D:\脚本\`. Those paths cause failures that are hard to diagnose. Use a plain English path like `D:\M7A`.
:::

### Configure the Managed Script

::: tip Interface names
Historical screenshots may show “Script Management”, “New Script”, or “User”. These are now “Managed scripts”, “New managed script”, and “Account”; the steps below use the current names.
:::

1. Open `March7th Launcher.exe`, read and close the default March7thAssistant announcement.
![AUTO-MAS configuration 1](/docs/img/script-guide/M7A/M7A-1.png)

2. Complete the setup wizard in March7thAssistant as prompted.
![AUTO-MAS configuration 2](/docs/img/script-guide/M7A/M7A-2.png)

3. Open `管理账号和轮流顺序` (Account management and rotation order), enable `多账号轮流运行` (Multi-account rotation), and configure the accounts taking part in rotation (this must be configured even with only one account).
![AUTO-MAS configuration 3](/docs/img/script-guide/M7A/M7A-3.png)

4. Open `设置->任务结束后` (Settings -> After task ends) and set `任务完成后` (After task completes) to `退出` (Exit).
![AUTO-MAS configuration 4](/docs/img/script-guide/M7A/M7A-4.png)

5. Open `设置->高级` (Settings -> Advanced) and enable `免 UAC 运行` (Run without UAC).
![AUTO-MAS configuration 5](/docs/img/script-guide/M7A/M7A-5.png)

6. Close March7thAssistant, then add the March7thAssistant script type in AUTO-MAS's Managed scripts.
![AUTO-MAS configuration 6](/docs/img/script-guide/M7A/AUTO-MAS-1.png)

7. In the script-type configuration, select the installation directory and configure as needed.
::: tip Auto-detect
Auto-detect usually finds the March7thAssistant installation directory. If it fails, select the directory manually to locate the March7thAssistant folder and click Check for updates once.
:::
![AUTO-MAS configuration 7](/docs/img/script-guide/M7A/AUTO-MAS-2.png)

8. Create accounts and adjust the configuration as needed.
::: tip About the upstream task
Unless you know exactly what you are doing, leave the upstream task at the default `完整运行` (Full run).
:::
![AUTO-MAS configuration 8](/docs/img/script-guide/M7A/AUTO-MAS-3.png)
