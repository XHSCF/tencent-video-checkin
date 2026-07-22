# 腾讯视频 VIP 每日签到提醒

适用于 Quantumult X 的腾讯视频 VIP 每日签到提醒脚本。每天北京时间 07:50 发送通知，点击通知即可打开腾讯视频 VIP 成长页面，然后手动完成签到。

## 为什么改为提醒

腾讯签到请求中的 `uskey` 会随 App 本机会话更新，而且没有可供 Quantumult X 独立调用的 HTTP 刷新接口。实测捕获到的凭证可能在数小时后失效，因此“捕获一次、长期自动签到”无法稳定工作。

提醒方案具有以下特点：

- 不保存 Cookie、Token、`uskey` 等账号凭证。
- 不需要 Rewrite、MitM 或证书解密。
- 不会误报自动签到成功。
- 点击通知可直接打开 VIP 成长页面。

## 脚本地址

```text
https://raw.githubusercontent.com/XHSCF/tencent-video-checkin/main/tencent_video_checkin.js
```

## 添加定时任务

每天北京时间 07:50 提醒：

```ini
[task_local]
50 7 * * * https://raw.githubusercontent.com/XHSCF/tencent-video-checkin/main/tencent_video_checkin.js, tag=腾讯视频签到提醒, enabled=true
```

也可以在 Quantumult X 的定时任务界面填写：

```text
名称：腾讯视频签到提醒
Cron：50 7 * * *
脚本：https://raw.githubusercontent.com/XHSCF/tencent-video-checkin/main/tencent_video_checkin.js
```

添加后请确认 Quantumult X 拥有通知权限。可先手动运行一次任务，检查通知能否弹出，以及点击后能否打开成长页面。

完整任务片段见 [`quantumult-x.conf`](./quantumult-x.conf)。

## 清理旧配置

旧的自动签到方案已经停用。请在 Quantumult X 中删除或关闭“腾讯视频 VIP 签到凭证捕获”远程重写资源，并从 MitM hostname 中移除仅为此脚本添加的 `vip.video.qq.com`。

仓库中的 [`rewrite.conf`](./rewrite.conf) 已改为空资源，方便已有订阅在刷新后停止拦截请求。

## 隐私说明

- 本脚本不读取、不保存、不上传账号凭证。
- 不需要提供 HAR。
- 签到仍由本人在腾讯官方页面手动完成。
