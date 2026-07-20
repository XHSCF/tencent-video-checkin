# 腾讯视频 VIP 每日签到

适用于 Quantumult X 的腾讯视频 VIP 会员每日签到脚本。脚本根据本人账号的正常签到请求编写，仅供个人自动化使用。

## 功能

- 自动捕获签到请求所需的 Cookie、`uskey`、`uskey_bus_infos_input` 和实际请求格式。
- 凭证只保存在 Quantumult X 本机 `$prefs`，不会写入 GitHub。
- 定时执行腾讯视频 VIP 签到。
- 自动忽略不带凭证的 OPTIONS 预检请求。
- 兼容 JSON 和表单编码两种腾讯接口响应。
- 通知签到所得 V力值、重复签到、登录失效、空响应和接口错误。

## 脚本地址

仓库发布后使用：

```text
https://raw.githubusercontent.com/XHSCF/tencent-video-checkin/main/tencent_video_checkin.js
```

## 安装

### 1. 远程添加凭证捕获 Rewrite（推荐）

在 Quantumult X 的“重写”页面添加远程资源：

```text
https://raw.githubusercontent.com/XHSCF/tencent-video-checkin/main/rewrite.conf
```

资源类型选择“重写”，资源解析器保持关闭。保存并启用“腾讯视频 VIP 签到凭证捕获”资源。该远程文件采用 Quantumult X 原生重写资源格式，已经包含 Rewrite 规则和 `vip.video.qq.com` MitM 主机名，不需要第三方解析器，也不需要手动把规则写入本地配置。

如果你的 Quantumult X 没有自动合并远程资源中的 MitM 主机名，再手动加入 `vip.video.qq.com` 即可。

### 2. 确认证书和 MitM

在 Quantumult X 中安装并完全信任 MitM 证书，确认 MitM 和 Rewrite 总开关均已开启。

手动配置方式仅作为远程资源不可用时的备用方案：

```ini
[mitm]
hostname = vip.video.qq.com
```

如果现有配置已经有 `[mitm]`，只需把 `vip.video.qq.com` 合并到原有 `hostname`，不要重复创建配置段。

```ini
[rewrite_local]
^https:\/\/vip\.video\.qq\.com\/rpc\/trpc\.new_task_system\.task_system\.TaskSystem\/CheckIn(?:\?.*)?$ url script-request-header https://raw.githubusercontent.com/XHSCF/tencent-video-checkin/main/tencent_video_checkin.js
```

启用 Rewrite 后，打开腾讯视频 VIP 成长页面并手动签到一次。收到“凭证保存成功”通知后，才可以使用定时任务。

当天已经完成签到时，请等到下一次可签到时再捕获。脚本不会把 HAR 中的账号凭证硬编码到仓库。

### 3. 远程添加定时任务

每天北京时间 07:50 执行：

```ini
[task_local]
50 7 * * * https://raw.githubusercontent.com/XHSCF/tencent-video-checkin/main/tencent_video_checkin.js, tag=腾讯视频签到, enabled=true
```

也可以在 Quantumult X 的定时任务界面填写：

```text
名称：腾讯视频签到
Cron：50 7 * * *
脚本：https://raw.githubusercontent.com/XHSCF/tencent-video-checkin/main/tencent_video_checkin.js
```

完整示例见 [`quantumult-x.conf`](./quantumult-x.conf)。

## 更新凭证

出现 HTTP 401、403、未登录、Token 过期或 `uskey` 失效时：

1. 保持 MitM 和 Rewrite 开启；
2. 在腾讯视频中重新登录；
3. 再手动执行一次签到；
4. 确认收到“凭证保存成功”通知。

新凭证会覆盖 Quantumult X 本机保存的旧凭证。

脚本会优先重放最近一次捕获的真实签到 URL、请求方法和请求正文。旧版凭证仍可继续读取，并会使用抓包确认过的默认签到地址。

如果出现“HTTP 200 但响应为空”，脚本会自动重试一次；重试后仍为空时，请重新完成一次手动签到以更新本机凭证。

## 安全说明

- 仅操作本人账号。
- 不要把 HAR、Cookie、Token、`uskey` 或 `$prefs` 内容提交到仓库。
- 本仓库只包含通用脚本，不包含任何账号信息。
- 腾讯接口可能调整；若签到失败，请重新抓取实际请求后再更新脚本。
