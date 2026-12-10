// 禁漫天堂（18comic）免登录漫画源 —— 适配 Venera / VeneraX / Venera-Next
// 只用官方 App v2 API（AES-ECB 加密响应），不需要账号，不需要代理
// 线路自动故障切换：任一线路 5xx/超时就换下一条，成功过的线路会被记住
class JmFree extends ComicSource {
    name = "禁漫天堂·免登录"
    key = "jm_free"
    version = "1.0.2"
    minAppVersion = "1.5.0"
    url = "https://raw.githubusercontent.com/wake1999/venera-jm/main/jm-free.js"

    // ==== 常量 ====
    static appVersion = "2.0.16"                    // tokenparam 里的客户端版本号
    static tokenSecret = "18comicAPPContent"        // token = md5(time + 这个串)
    static dataSecret = "185Hcomic3PAPP7R"          // 响应解密 = AES-ECB(md5hex(time + 这个串))
    static domainListUrl = "https://rup4a04-c02.tos-cn-hongkong.bytepluses.com/newsvr-2025.txt"
    static domainListSecret = "diosfjckwpqpdfjkvnqQjsik"

    // 内置线路（2026-12 实测可用；启动时会尝试从官方发布页刷新）
    static builtinDomains = [
        "www.cdngwc.net",
        "www.cdngwc.club",
        "www.cdnutc.club",
        "www.cdnutc.cc",
        "www.cdnutc.me",
    ]
    static fallbackImgHost = "https://cdn-msp2.jmdanjonproxy.vip"
    static ua = "Mozilla/5.0 (Linux; Android 10; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36"

    get baseHeaders() {
        return {
            "Accept": "*/*",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
            "Origin": "https://localhost",
            "Referer": "https://localhost/",
            "User-Agent": JmFree.ua,
            "X-Requested-With": "com.example.app",
        }
    }

    get imgHeaders() {
        return {
            "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
            "Referer": "https://localhost/",
            "User-Agent": JmFree.ua,
            "X-Requested-With": "com.example.app",
        }
    }

    apiHeaders(time) {
        const token = Convert.hexEncode(Convert.md5(Convert.encodeUtf8(`${time}${JmFree.tokenSecret}`)))
        return Object.assign({}, this.baseHeaders, {
            "Authorization": "Bearer",
            "token": token,
            "tokenparam": `${time},${JmFree.appVersion}`,
        })
    }

    // ==== 加解密 ====
    // key = utf8(hex(md5(utf8(secret)))，AES-256-ECB；明文尾部可能残留填充，截出 JSON 主体
    decodePayload(secret, base64) {
        const key = Convert.encodeUtf8(Convert.hexEncode(Convert.md5(Convert.encodeUtf8(secret))))
        const bytes = Convert.decodeBase64(base64)
        let text = ""
        try {
            text = Convert.decodeUtf8(Convert.decryptAesEcb(bytes, key))
        } catch (e) {
            // 个别实现带 PKCS7 填充，失败时按无填充再解一次
            text = Convert.decodeUtf8(bytes)
        }
        const start = Math.min(
            text.indexOf("{") === -1 ? text.length : text.indexOf("{"),
            text.indexOf("[") === -1 ? text.length : text.indexOf("[")
        )
        const endBrace = text.lastIndexOf("}")
        const endBracket = text.lastIndexOf("]")
        const end = Math.max(endBrace, endBracket)
        if (start >= text.length || end <= start) throw "响应解密失败"
        return JSON.parse(text.substring(start, end + 1))
    }

    // ==== 线路管理 ====
    domainList() {
        const cached = this.loadData("domains")
        if (cached && cached.length) return cached
        return JmFree.builtinDomains.slice()
    }

    async refreshDomains(showMessage) {
        let list = []
        try {
            const res = await Network.get(JmFree.domainListUrl, this.baseHeaders)
            if (res.status !== 200) throw `HTTP ${res.status}`
            const clean = res.body.replace(/[^A-Za-z0-9+/=]/g, "")
            const json = this.decodePayload(JmFree.domainListSecret, clean)
            if (json && json.Server && json.Server.length) list = json.Server
        } catch (e) {
            if (showMessage) UI.showMessage(`刷新线路失败：${e}\n继续使用本地线路`)
            return this.domainList()
        }
        if (list.length === 0) return this.domainList()
        this.saveData("domains", list)
        this.saveData("goodIndex", 0)
        if (showMessage) UI.showMessage(`线路已更新：\n${list.join("\n")}`)
        return list
    }

    // 请求 + 自动换线 + 记住可用线路
    // validate: 可选，返回 false 视为该线路数据残缺，继续换线
    async requestJson(path, validate) {
        const domains = this.domainList()
        let start = this.loadData("goodIndex") || 0
        if (start < 0 || start >= domains.length) start = 0
        let lastError = null
        for (let i = 0; i < domains.length; i++) {
            const index = (start + i) % domains.length
            const domain = domains[index]
            const time = Math.floor(Date.now() / 1000)
            try {
                const res = await Network.get(`https://${domain}${path}`, this.apiHeaders(time))
                if (res.status !== 200) {
                    lastError = `${domain} 返回 ${res.status}`
                    continue
                }
                const body = JSON.parse(res.body)
                if (!body || !body.data) {
                    lastError = `${domain} 返回空数据`
                    continue
                }
                const data = this.decodePayload(`${time}${JmFree.dataSecret}`, body.data)
                if (validate && !validate(data)) {
                    lastError = `${domain} 返回数据不完整`
                    continue
                }
                this.saveData("goodIndex", index)
                return data
            } catch (e) {
                lastError = `${domain}: ${e}`
            }
        }
        throw lastError || "所有线路都不可用"
    }

    // ==== 图片线路 ====
    imageHost() {
        const cached = this.loadData("img")
        const shunt = `${this.loadSetting("imageStream") ?? "3"}`
        if (cached && cached.shunt === shunt && cached.host) return cached.host
        return JmFree.fallbackImgHost
    }

    async refreshImageHost(showMessage) {
        const shunt = `${this.loadSetting("imageStream") ?? "3"}`
        try {
            const setting = await this.requestJson(`/setting?app_img_shunt=${shunt}&express=`)
            if (setting && setting.img_host) {
                this.saveData("img", { shunt: shunt, host: setting.img_host })
                if (showMessage) UI.showMessage(`圖片線 ${shunt}\n${setting.img_host}`)
                return setting.img_host
            }
        } catch (e) {
            if (showMessage) UI.showMessage(`取得圖片線失敗：${e}`)
        }
        return this.imageHost()
    }

    async autoPickImageHost() {
        const result = []
        for (const shunt of ["1", "2", "3", "4"]) {
            try {
                const setting = await this.requestJson(`/setting?app_img_shunt=${shunt}&express=`)
                if (!setting || !setting.img_host) continue
                const start = Date.now()
                const res = await Network.fetchBytes("GET", `${setting.img_host}/media/albums/1488631_3x4.jpg`, this.imgHeaders, null)
                if (res.status === 200 && res.body && res.body.byteLength > 2000) {
                    result.push({ shunt: shunt, host: setting.img_host, ms: Date.now() - start })
                }
            } catch (e) { }
        }
        if (result.length === 0) {
            UI.showMessage("四條圖片線都測不通，保留預設線路")
            return
        }
        result.sort((a, b) => a.ms - b.ms)
        const best = result[0]
        this.saveData("img", { shunt: best.shunt, host: best.host })
        UI.showMessage(`最快線路 ${best.shunt}（${best.ms}ms）\n${best.host}\n\n若要固定使用，請到設定把「圖片線路」改成 ${best.shunt} 並重開 App`)
    }

    init() {
        if (this.loadSetting("refreshAtStart") !== false) {
            this.refreshDomains(false)
        }
        this.refreshImageHost(false)
    }

    // ==== 数据映射 ====
    // JM 接口把 likes / comment_total / total_views 都当字符串返回（"531"），
    // 直接塞进 Dart 的 int? 字段会抛 type 'String' is not a subtype of type 'int?'
    intOrZero(value) {
        const n = Number(value)
        return Number.isFinite(n) ? Math.floor(n) : 0
    }

    // author / name 可能是字符串也可能是数组，统一转成文本
    text(value) {
        if (value === null || value === undefined) return ""
        if (Array.isArray(value)) {
            return value.filter((x) => x !== null && x !== undefined).map((x) => `${x}`).join(" ").trim()
        }
        return `${value}`.trim()
    }

    parseComic(o) {
        const id = `${o.id}`
        let cover = `${this.imageHost()}/media/albums/${id}_3x4.jpg`
        if (o.image && typeof o.image === "string" && o.image.startsWith("/")) {
            cover = `${this.imageHost()}${o.image}`
        }
        const tags = []
        if (o.category && o.category.title) tags.push(o.category.title)
        if (o.category_sub && o.category_sub.title) tags.push(o.category_sub.title)
        return new Comic({
            id: id,
            title: this.text(o.name),
            subTitle: this.text(o.author),
            cover: cover,
            tags: tags,
            description: o.description || "",
        })
    }

    loadCategoryComics(param, option, page) {
        const c = encodeURIComponent(param)
        return this.requestJson(`/categories/filter?o=${option}&c=${c}&page=${page}`, (d) => d && Array.isArray(d.content))
    }

    // ==== 发现页 ====
    explore = [
        {
            title: "推薦",
            type: "multiPartPage",
            load: async (page) => {
                const groups = await this.requestJson("/promote?page=0", (d) => Array.isArray(d) && d.length > 0)
                const result = []
                for (const group of groups) {
                    if (group.type === "library" || group.type === "novels") continue
                    if (!group.content || group.content.length === 0) continue
                    result.push({
                        title: group.title,
                        comics: group.content.map((e) => this.parseComic(e)),
                    })
                }
                return result
            },
        },
        {
            title: "韓漫更新",
            type: "multiPageComicList",
            load: async (page) => {
                const data = await this.requestJson(
                    `/categories/filter?o=mr&c=hanman&page=${page}`,
                    (d) => d && Array.isArray(d.content)
                )
                const total = data.total || 0
                return {
                    comics: (data.content || []).map((e) => this.parseComic(e)),
                    maxPage: Math.max(1, Math.ceil(total / 80)),
                }
            },
        },
        {
            title: "本週必看",
            type: "multiPageComicList",
            load: async (page) => {
                const week = await this.requestJson("/week", (d) => d && Array.isArray(d.categories))
                const cats = (week && week.categories) || []
                if (cats.length === 0) return { comics: [], maxPage: 1 }
                const data = await this.requestJson(`/week/filter?id=${cats[0].id}&type=manga&page=0`, (d) => d && Array.isArray(d.list))
                const list = (data && data.list) || []
                return { comics: list.map((e) => this.parseComic(e)), maxPage: 1 }
            },
        },
    ]

    // ==== 分类 ====
    category = {
        title: "禁漫天堂",
        parts: [
            {
                name: "分類",
                type: "fixed",
                categories: ["最新A漫", "同人", "單本", "短篇", "其他類", "韓漫", "美漫", "Cosplay", "3D", "禁漫漢化組"],
                itemType: "category",
                categoryParams: ["0", "doujin", "single", "short", "another", "hanman", "meiman", "another_cosplay", "3D", "禁漫漢化組"],
            },
            {
                name: "無修正",
                type: "fixed",
                categories: ["無修正", "劇情向", "青年漫", "校服", "純愛", "人妻", "教師", "百合", "NTR", "全彩", "完結"],
                itemType: "search",
            },
            {
                name: "屬性",
                type: "fixed",
                categories: ["御姐", "熟女", "巨乳", "貧乳", "女僕", "護士", "泳裝", "眼鏡", "連褲襪", "兔女郎", "調教", "催眠", "觸手", "獵奇"],
                itemType: "search",
            },
        ],
        enableRankingPage: true,
    }

    categoryComics = {
        load: async (category, param, options, page) => {
            const option = (options && options[0]) || "mr"
            const data = await this.loadCategoryComics(param ?? category, option, page)
            const total = data.total || 0
            const comics = (data.content || []).map((e) => this.parseComic(e))
            return { comics: comics, maxPage: Math.max(1, Math.ceil(total / 80)) }
        },
        optionList: [
            {
                options: [
                    "mr-最新",
                    "mv-總排行",
                    "mv_m-月排行",
                    "mv_w-周排行",
                    "mv_t-日排行",
                    "mp-最多圖片",
                    "tf-最多喜歡",
                ],
            },
        ],
        ranking: {
            options: ["mv-總排行", "mv_m-月排行", "mv_w-周排行", "mv_t-日排行"],
            load: async (option, page) => {
                const data = await this.loadCategoryComics("0", option, page)
                const total = data.total || 0
                return {
                    comics: (data.content || []).map((e) => this.parseComic(e)),
                    maxPage: Math.max(1, Math.ceil(total / 80)),
                }
            },
        },
    }

    // ==== 搜索 ====
    search = {
        load: async (keyword, options, page) => {
            const option = (options && options[0]) || "mr"
            const q = encodeURIComponent(keyword.trim()).replace(/%20/g, "+")
            let path = `/search?search_query=${q}&o=${option}`
            if (page > 1) path += `&page=${page}`
            const data = await this.requestJson(path, (d) => d && Array.isArray(d.content))
            const total = data.total || 0
            return {
                comics: (data.content || []).map((e) => this.parseComic(e)),
                maxPage: Math.max(1, Math.ceil(total / 80)),
            }
        },
        optionList: [
            {
                type: "select",
                label: "排序",
                options: [
                    "mr-最新",
                    "mv-總排行",
                    "mv_m-月排行",
                    "mv_w-周排行",
                    "mv_t-日排行",
                    "mp-最多圖片",
                    "tf-最多喜歡",
                ],
            },
        ],
    }

    // ==== 详情 / 章节 / 图片 ====
    comic = {
        loadInfo: async (id) => {
            const data = await this.requestJson(`/album?id=${id}`, (d) => d && d.id !== undefined && d.id !== null)

            // 章节：series 可能是 [{...}] 也可能是 [[{...},{...}]]
            const chapters = {}
            let order = 0
            for (const group of data.series || []) {
                const list = Array.isArray(group) ? group : [group]
                for (const ch of list) {
                    if (!ch || ch.id === undefined || ch.id === null) continue
                    order++
                    chapters[`${ch.id}`] = this.text(ch.name) || `第${order}話`
                }
            }
            if (Object.keys(chapters).length === 0) chapters[`${data.id}`] = "第1話"

            // 标签
            const tagList = []
            for (const tag of data.tags || []) {
                if (typeof tag === "string" && tag) tagList.push(tag)
                else if (tag && tag.name) tagList.push(tag.name)
            }
            const tags = {}
            if (tagList.length) tags["標籤"] = tagList

            const recommend = (data.related_list || []).map((e) => this.parseComic(e))

            return new ComicDetails({
                title: this.text(data.name),
                subtitle: this.text(data.author),
                cover: `${this.imageHost()}/media/albums/${data.id}_3x4.jpg`,
                description: this.text(data.description),
                tags: tags,
                chapters: chapters,
                isFavorite: false,
                recommend: recommend,
                likesCount: this.intOrZero(data.likes),
                commentCount: this.intOrZero(data.comment_total),
                uploadTime: data.addtime ? `${data.addtime}` : null,
                url: `https://18comic.vip/album/${data.id}/`,
            })
        },

        loadEp: async (comicId, epId) => {
            const ep = epId || comicId
            const data = await this.requestJson(`/chapter?id=${ep}`, (d) => d && Array.isArray(d.images) && d.images.length > 0)
            const host = this.imageHost()
            const images = (data.images || []).map((name) => `${host}/media/photos/${ep}/${this.text(name)}`)
            if (images.length === 0) throw "本章節沒有圖片"
            return { images: images }
        },

        // 禁漫会把长图切成 N 段后倒序重排，这里按官方算法还原
        scrambleBlocks(epId, name) {
            const id = Number(epId)
            if (!id || isNaN(id) || id < 220980) return 0
            if (id < 268850) return 10
            const hash = Convert.hexEncode(Convert.md5(Convert.encodeUtf8(`${id}${name}`)))
            const code = hash.charCodeAt(hash.length - 1)
            const remainder = id > 421926 ? code % 8 : code % 10
            return remainder * 2 + 2
        },

        onImageLoad: (url, comicId, epId) => {
            const config = { headers: this.imgHeaders }
            if (this.loadSetting("decodeImage") === false) return config
            if (url.endsWith(".gif")) return config
            const fileName = url.substring(url.lastIndexOf("/") + 1)
            const name = fileName.replace(/\.[^.]+$/, "")
            const num = this.comic.scrambleBlocks(epId || comicId, name)
            if (num <= 1) return config
            config.modifyImage = `
                let modifyImage = (image) => {
                    const num = ${num}
                    let blockSize = Math.floor(image.height / num)
                    let remainder = image.height % num
                    let blocks = []
                    for (let i = 0; i < num; i++) {
                        let start = i * blockSize
                        let end = start + blockSize + (i !== num - 1 ? 0 : remainder)
                        blocks.push({ start: start, end: end })
                    }
                    let res = Image.empty(image.width, image.height)
                    let y = 0
                    for (let i = blocks.length - 1; i >= 0; i--) {
                        let block = blocks[i]
                        let currentHeight = block.end - block.start
                        res.fillImageRangeAt(0, y, image, 0, block.start, image.width, currentHeight)
                        y += currentHeight
                    }
                    return res
                }
            `
            return config
        },

        onThumbnailLoad: (url) => {
            return { headers: this.imgHeaders }
        },

        idMatch: "^(\\d+|jm\\d+)$",

        link: {
            domains: ["18comic.vip", "18comic.org", "18comic.art", "jmcomic.me", "jmcomic1.me"],
            linkToId: (url) => {
                const match = url.match(/\/album\/(\d+)/)
                if (match) return match[1]
                const photo = url.match(/\/photo\/(\d+)/)
                if (photo) return photo[1]
                return null
            },
        },

        onClickTag: (namespace, tag) => {
            return { action: "search", keyword: tag }
        },
    }

    // ==== 设置 ====
    settings = {
        imageStream: {
            title: "圖片線路",
            type: "select",
            options: [
                { value: "1", text: "圖源1" },
                { value: "2", text: "圖源2" },
                { value: "3", text: "圖源3" },
                { value: "4", text: "圖源4" },
            ],
            default: "3",
        },
        decodeImage: {
            title: "解碼打亂圖片",
            type: "switch",
            default: true,
        },
        refreshAtStart: {
            title: "啟動時刷新線路",
            type: "switch",
            default: true,
        },
        refreshDomains: {
            title: "刷新線路列表",
            type: "callback",
            buttonText: "刷新",
            callback: () => this.refreshDomains(true),
        },
        pickImageHost: {
            title: "圖片線路測速",
            type: "callback",
            buttonText: "測速",
            callback: () => this.autoPickImageHost(),
        },
    }

    translation = {
        "zh_CN": {
            "圖片線路": "图片线路",
            "解碼打亂圖片": "解码打乱图片",
            "啟動時刷新線路": "启动时刷新线路",
            "刷新線路列表": "刷新线路列表",
            "刷新": "刷新",
            "圖片線路測速": "图片线路测速",
            "測速": "测速",
        },
        "zh_TW": {},
        "en": {
            "圖片線路": "Image stream",
            "解碼打亂圖片": "Decode scrambled images",
            "啟動時刷新線路": "Refresh domains on start",
            "刷新線路列表": "Refresh domain list",
            "刷新": "Refresh",
            "圖片線路測速": "Test image streams",
            "測速": "Test",
        },
    }
}
