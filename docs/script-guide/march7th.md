---
title: 三月七用户指南
description: 在AUTO-MAS中调度三月七
date: 2025-11-08
---

# 三月七小助手用户指南

## 在AUTO-MAS中调度三月七

### 什么是 三月七小助手？

三月七小助手是一个崩坏星穹铁道的第三方软件，能够轻松完成崩坏星穹铁道日常代理、差分宇宙等重复性无趣工作。

**详情信息请查阅**：

<Box :items="[
{ name: '三月七小助手 官网', link: 'https://m7a.top/#/', image: 'https://m7a.top/assets/screenshot/March7th.png', },
{ name: '三月七小助手 GitHub', link: 'https://github.com/moesnow/March7thAssistant', image: { light: '/icons/github.svg', dark: '/icons/github-dark.svg', }, },]"/>

## 

### 安装 三月七

1. 前往 <Pill name="三月七小助手 官网" image="https://m7a.top/assets/screenshot/March7th.png" link="https://m7a.top/#/"/>、<Pill name="三月七小助手 仓库" :image="{ light: '/icons/github.svg', dark: '/icons/github-dark.svg', }" link="https://github.com/moesnow/March7thAssistant/releases/"/> 或 <Pill name="Mirror 酱" image="https://mirrorchyan.com/favicon.ico" link="https://mirrorchyan.com/zh/projects?scouce=AUTO-MAS-Web&rid=March7thAssistant&channel=stable"/> 下载软件压缩包。
2. 将 三月七小助手 压缩包解压至任意文件夹。

::: warning 别解压到中文路径
三月七小助手（以及其他通用脚本）都不要放在带中文的文件夹里，比如 `D:\脚本\`。中文路径容易引发莫名其妙的报错，用 `D:\M7A` 这样的纯英文路径。
:::


### 设置托管

::: tip 界面名称
历史截图中的“脚本管理／新建脚本／用户”对应当前的“托管管理／新建托管／账号”，以下步骤使用当前名称。
:::

1. 打开 `March7th Launcher.exe`，阅读并关闭三月七小助手的默认公告。
![AUTO_MAS配置1](/docs/img/script-guide/M7A/M7A-1.png)

2. 在三月七小助手中按指引完成配置。
![AUTO_MAS配置2](/docs/img/script-guide/M7A/M7A-2.png)

3. 打开 `管理账号和轮流顺序` ，启用 `多账号轮流运行` ，并配置参与轮流的账号（只有单账号也要配）
![AUTO_MAS配置3](/docs/img/script-guide/M7A/M7A-3.png)

4. 打开 `设置->任务结束后` ，将 `任务完成后` 调整为 `退出` 。
![AUTO_MAS配置4](/docs/img/script-guide/M7A/M7A-4.png)

5. 打开 `设置->高级` ，启用 `免 UAC 运行` 。
![AUTO_MAS配置5](/docs/img/script-guide/M7A/M7A-5.png)

6. 关闭三月七小助手，在AUTO-MAS的托管管理中添加三月七小助手专项。
![AUTO_MAS配置6](/docs/img/script-guide/M7A/AUTO-MAS-1.png)

7. 在专项配置中选择安装目录并按需配置。
::: tip 自动查找
一般自动查找都可以找到三月七小助手的安装目录，若定位失败，请通过选择目录手动定位三月七小助手的位置并点击一次检查更新。
:::
![AUTO_MAS配置7](/docs/img/script-guide/M7A/AUTO-MAS-2.png)

8. 按需创建用户并调整配置。
::: tip 关于上游任务
除非您清晰的知道您在干什么，否则请保持上游任务为默认的 `完整运行` 。
:::
![AUTO_MAS配置8](/docs/img/script-guide/M7A/AUTO-MAS-3.png)