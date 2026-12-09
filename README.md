# venera 漫画源仓库

给 [Venera](https://github.com/venera-app/venera) / [VeneraX](https://github.com/Kyosee/VeneraX) / Venera-Next 用的源集合。

## 订阅

把下面地址填进 App：**设置 → 漫画源 → 仓库 URL（Repo URL）**，列表里点「添加」即可。

```
https://cdn.jsdelivr.net/gh/USER/REPO@main/index.json
```

国内打不开 jsDelivr 时换镜像（内容一致）：

```
https://fastly.jsdelivr.net/gh/USER/REPO@main/index.json
https://gcore.jsdelivr.net/gh/USER/REPO@main/index.json
https://ghproxy.net/https://raw.githubusercontent.com/USER/REPO/main/index.json
```

## 源

| 名称 | key | 说明 |
|---|---|---|
| 禁漫天堂（修复版·可登录） | `jm` | 基于官方 1.4.0 修复：新线路、逐线路重试、图片解码；保留登录/收藏/签到/评论 |
| 禁漫天堂（免登录轻量版） | `jm_free` | 无账号模块，打开即看 |

## 更新

1. 改 `jm-fixed.js` / `jm-free.js`，把文件里的 `version` 加一。
2. 同步改 `index.json` 里对应条目的 `version`。
3. 提交推送；App 里「刷新 / 检查更新」即可。

jsDelivr 缓存需要手动清：`https://purge.jsdelivr.net/gh/USER/REPO@main/index.json`。