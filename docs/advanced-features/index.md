# 进阶功能

基础用法跑通之后，可以再看看这些功能：

- [模拟器管理](/docs/advanced-features/emulator) —— 登记一次模拟器，各托管的模拟器配置由 AUTO-MAS 统一填。用模拟器的话建议先配这个。
- [执行会话](/docs/advanced-features/desktop-session) —— 通过桌面分身或本地多用户在独立的 Windows 桌面运行 PC 托管，按提示处理环境检测和连接问题。
- [推送通知](/docs/advanced-features/notification) —— 代理完了发消息到你的邮箱或手机。
- [失败回放](/docs/advanced-features/failure-replay) —— 配置 OBS 回放缓存，在自动代理失败后从历史记录查看视频。
- [游戏签到工具](/docs/advanced-features/game-sign) —— 自动完成各游戏社区的每日签到。
- [MCP 服务](/docs/advanced-features/mcp) —— 让 AI 替你操作 AUTO-MAS。
- [自定义外观包](/docs/advanced-features/appearance) —— 导入 ZIP 外观包，替换配色、背景、菜单图标和光标。
- [桌宠包制作与导入](/docs/advanced-features/mascot) —— 制作独立桌宠包，加入待机、工作、鼠标视线、任务结果和拖拽动画。
- [让电脑定时开机](/docs/advanced-features/Timed-Startup) —— 让电脑定时自动开机
- [免密开机直达桌面](/docs/advanced-features/skip-password) —— 让电脑开机时跳过开机密码输入与锁屏界面
- [定时/延迟自启软件](/docs/advanced-features/Timed-app-start) —— 让 AUTO-MAS 定时/延迟自启
- [使用 Bot 自助排障](/docs/advanced-features/cnb-bot) —— 在 AUTO-MAS QQ 群中上传日志包，让机器人分析问题。

## 参考信息

### 常见日期时间格式符号对照表

配 [通用调度](/docs/script-guide/general) 时会用到：把日志里的日期时间改写成下面这些符号。

| 符号     | 表示内容         | 示例       |
|----------|-----------------|------------|
| `%Y`     | 四位数的年份     | 2025       |
| `%m`     | 两位数的月份     | 07         |
| `%d`     | 两位数的日期     | 16         |
| `%H`     | 小时（24小时制） | 14         |
| `%M`     | 分钟            | 30         |
| `%S`     | 秒              | 45         |
| `%f`     | 毫秒（3位）	    | 123        |
| `%f`     | 微秒（6位）	    | 123456     |
| `%A`     | 星期全称         | Wednesday  |
| `%a`     | 星期简称         | Wed        |
| `%B`     | 月份全称         | July       |
| `%b`     | 月份简称         | Jul        |
