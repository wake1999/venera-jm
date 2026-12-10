class JM extends ComicSource {
    // Note: The fields which are marked as [Optional] should be removed if not used

    // name of the source
    name = "禁漫天堂"

    // unique id of the source
    key = "jm"

    version = "1.5.8"

    minAppVersion = "1.5.0"

    static jmVersion = "2.0.16"

    static jmPkgName = "com.example.app"

    // update url
    url = "https://raw.githubusercontent.com/wake1999/venera-jm/main/jm-fixed.js"

    dailyCheckInInProgress = false

    // 2026-12 实测可用的接口线路（旧的 cdntwice/cdnsha/cdnaspa/cdnntr 全部失效）
    static fallbackServers = [
        "www.cdngwc.net",
        "www.cdngwc.club",
        "www.cdnutc.club",
        "www.cdnutc.cc",
        "www.cdnutc.me",
    ];

    // v1.4.0 的隐藏 bug：apiDomains 从未初始化，init 刷新失败时 baseUrl 直接抛异常
    static apiDomains = [
        "www.cdngwc.net",
        "www.cdngwc.club",
        "www.cdnutc.club",
        "www.cdnutc.cc",
        "www.cdnutc.me",
    ]

    static imageUrl = "https://cdn-msp.jmapinodeudzn.net"

    static ua = "Mozilla/5.0 (Linux; Android 10; K; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36"

    get ua() {
        return JM.ua;
    }

    get baseUrl() {
        let domains = (JM.apiDomains && JM.apiDomains.length) ? JM.apiDomains : JM.fallbackServers
        let index = parseInt(this.loadSetting('apiDomain')) - 1
        if (isNaN(index) || index < 0 || index >= domains.length) index = 0
        return `https://${domains[index]}`
    }

    get imageUrl() {
        return JM.imageUrl
    }

    overwriteApiDomains(domains) {
        if (domains.length != 0) JM.apiDomains = domains
    }

    overwriteImgUrl(url) {
        if (url.length != 0) JM.imageUrl = url
    }

    isNum(str) {
        return /^\d+$/.test(str)
    }

    get baseHeaders() {
        return {
            "Accept": "*/*",
            "Accept-Encoding": "gzip, deflate, br, zstd",
            "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
            "Connection": "keep-alive",
            "Origin": "https://localhost",
            "Referer": "https://localhost/",
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Site": "cross-site",
            "X-Requested-With": JM.jmPkgName,
        }
    }

    getApiHeaders(time) {
        if (this.loadSetting("dailyCheckInTask")) {
            this.dailyCheckIn(true).catch(() => { })
        }
        const jmAuthKey = "18comicAPPContent"
        let token = Convert.md5(Convert.encodeUtf8(`${time}${jmAuthKey}`))

        return {
            ...this.baseHeaders,
            "Authorization": "Bearer",
            "Sec-Fetch-Storage-Access": "active",
            "token": Convert.hexEncode(token),
            "tokenparam": `${time},${JM.jmVersion}`,
            "User-Agent": this.ua,
        }
    }

    getImgHeaders() {
        return {
            "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
            "Accept-Encoding": "gzip, deflate, br, zstd",
            "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
            "Connection": "keep-alive",
            "Referer": "https://localhost/",
            "Sec-Fetch-Dest": "image",
            "Sec-Fetch-Mode": "no-cors",
            "Sec-Fetch-Site": "cross-site",
            "Sec-Fetch-Storage-Access": "active",
            "User-Agent": this.ua,
            "X-Requested-With": JM.jmPkgName,
        }
    }

    getCoverUrl(id) {
        return `${this.imageUrl}/media/albums/${id}_3x4.jpg`
    }

    getImageUrl(id, imageName) {
        return `${this.imageUrl}/media/photos/${id}/${imageName}`
    }

    getAvatarUrl(imageName) {
        return `${this.imageUrl}/media/users/${imageName}`
    }

    async init() {
        if (this.loadSetting('refreshDomainsOnStart')) {
            try { await this.refreshApiDomains(false) } catch (e) { }
        }
        try { await this.refreshImgUrl(false) } catch (e) { }
    }

    /**
     *
     * @param showConfirmDialog {boolean}
     */
    async refreshApiDomains(showConfirmDialog) {
        let url = "https://rup4a04-c02.tos-cn-hongkong.bytepluses.com/newsvr-2025.txt"
        let domainSecret = "diosfjckwpqpdfjkvnqQjsik"
        let title = ""
        let message = ""
        let servers = []
        let domains = []
        let res = null;
        try {
            res = await fetch(url, { headers: this.baseHeaders });
        } catch (error) {
            res = null;
        }
        if (res && res.status === 200) {
            let data = this.convertData(await res.text(), domainSecret)
            let json = JSON.parse(data)
            if (json["Server"]) {
                title = "Update Success"
                message = "\n"
                servers = json["Server"].slice(0, 4)
            }
        }
        if (servers.length === 0) {
            title = "Update Failed"
            message = `Using built-in domains:\n\n`
            servers = JM.fallbackServers
        }
        for (let i = 0; i < servers.length; i++) {
            message = message + `線路${i + 1}:  ${servers[i]}\n\n`
            domains.push(servers[i])
        }
        if (showConfirmDialog) {
            UI.showDialog(
                title,
                message,
                [
                    {
                        text: "Cancel",
                        callback: () => {}
                    },
                    {
                        text: "Apply",
                        callback: () => {
                            this.overwriteApiDomains(domains)
                            this.refreshImgUrl(true)
                        }
                    }
                ]
            )
        } else {
            this.overwriteApiDomains(domains)
        }
    }

    /**
     *
     * @param showMessage {boolean}
     */
    async refreshImgUrl(showMessage) {
        let index = this.loadSetting('imageStream') ?? 1
        try {
            let res = await this.get(
                `${this.baseUrl}/setting?app_img_shunt=${index}&express=`
            )
            let setting = JSON.parse(res)
            if (setting["img_host"]) {
                if (showMessage) {
                    UI.showMessage(`Image Stream ${index}:\n${setting["img_host"]}`)
                }
                this.overwriteImgUrl(setting["img_host"])
            }
        } catch (e) {
            if (showMessage) {
                UI.showMessage(`圖片線取得失敗，改用預設：\n${JM.imageUrl}`)
            }
        }
    }

    /**
     *
     * @param comic {object}
     * @returns {Comic}
     */
    parseComic(comic) {
        let id = comic.id.toString()
        let author = comic.author
        let title = comic.name
        let description = comic.description ?? ""
        let cover = this.getCoverUrl(id)
        let tags =[]
        if(comic["category"] && comic["category"]["title"]) {
            tags.push(comic["category"]["title"])
        }
        if(comic["category_sub"] && comic["category_sub"]["title"]) {
            tags.push(comic["category_sub"]["title"])
        }
        return new Comic({
            id: id,
            title: title,
            subTitle: author,
            cover: cover,
            tags: tags,
            description: description
        })
    }

    /**
     *
     * @param input {string}
     * @param secret {string}
     * @returns {string}
     */
    convertData(input, secret) {  
        let key = Convert.encodeUtf8(Convert.hexEncode(Convert.md5(Convert.encodeUtf8(secret))))
        let data = Convert.decodeBase64(input)
        let decrypted = Convert.decryptAesEcb(data, key)
        let res = Convert.decodeUtf8(decrypted)
        let start = 0
        while (start < res.length && res[start] !== '{' && res[start] !== '[') {
            start++
        }
        let end = res.length - 1
        while(end > start && res[end] !== '}' && res[end] !== ']') {
            end--
        }
        return res.substring(start, end + 1)
    }

    /**
     * 逐条线路请求：某条线路 5xx / 超时 / 返回残缺数据就换下一条
     * @param path {string} 以 / 开头的接口路径
     * @param method {string} GET | POST
     * @param body {string?} POST 表单体
     * @returns {Promise<string>} 解密后的 JSON 文本
     */
    async request(path, method, body) {
        let domains = (JM.apiDomains && JM.apiDomains.length) ? JM.apiDomains : JM.fallbackServers
        let start = this.loadData('domainIndex') || 0
        if (start < 0 || start >= domains.length) start = 0
        let kJmSecret = "185Hcomic3PAPP7R"
        let lastError = null
        for (let i = 0; i < domains.length; i++) {
            let index = (start + i) % domains.length
            let domain = domains[index]
            let time = Math.floor(Date.now() / 1000)
            try {
                let res
                if (method === 'POST') {
                    res = await Network.post(`https://${domain}${path}`, {
                        ...this.getApiHeaders(time),
                        "Content-Type": "application/x-www-form-urlencoded"
                    }, body)
                } else {
                    res = await Network.get(`https://${domain}${path}`, this.getApiHeaders(time))
                }
                if (res.status === 401) {
                    let json = {}
                    try { json = JSON.parse(res.body) } catch (e) { }
                    let message = json.errorMsg
                    if (message === "請先登入會員" && this.isLogged) throw 'Login expired'
                    let err = new Error(message ?? ('Invalid Status Code: ' + res.status))
                    err.auth = true
                    throw err
                }
                if (res.status !== 200) {
                    lastError = `${domain} 返回 ${res.status}`
                    continue
                }
                let json = JSON.parse(res.body)
                if (!json || typeof json.data !== 'string') {
                    lastError = `${domain} 返回空数据`
                    continue
                }
                this.saveData('domainIndex', index)
                return this.convertData(json.data, `${time}${kJmSecret}`)
            } catch (e) {
                if (e === 'Login expired' || (e && e.auth)) throw e
                lastError = `${domain}: ${e}`
            }
        }
        throw new Error(lastError ?? '所有线路均不可用')
    }

    async get(url) {
        return this.request(url.replace(/^https?:\/\/[^/]+/, ''), 'GET', null)
    }

    async post(url, body) {
        return this.request(url.replace(/^https?:\/\/[^/]+/, ''), 'POST', body)
    }

    async dailyCheckIn(isTask = false) {
        if (this.dailyCheckInInProgress) return
        this.dailyCheckInInProgress = true
        const throwError = (msg) => {
            UI.showMessage(msg)
            throw msg
        }
        try {
            const lastCheckInDate = this.loadData("lastCheckInDate")
            const today = new Date().toLocaleDateString('zh-CN')
            if (lastCheckInDate && lastCheckInDate === today) {
                if (isTask) return
                throwError("Already checked in today")
            }
            if (!this.isLogged) {
                if (isTask) return
                throwError("Please login to check-in")
            }
            const uid = this.loadData("uid")
            if (!uid) {
                throwError("Invalid uid, please login again")
            }
            const checkRecordRes = await this.get(`${this.baseUrl}/daily?user_id=${uid}`)
            const checkRecord = JSON.parse(checkRecordRes)
            if (!('daily_id' in checkRecord)) {
                throwError("Invalid daily_id, check-in failed")
            }
            const daily_id = checkRecord.daily_id
            const checkResultRes = await this.post(`${this.baseUrl}/daily_chk`, `user_id=${uid}&daily_id=${daily_id}`)
            const checkResult = JSON.parse(checkResultRes)
            if (!checkResult.msg) {
                throwError("Invalid check-in result, check-in failed")
            }
            UI.showMessage(checkResult.msg)
            this.saveData("lastCheckInDate", today)
        } finally {
            this.dailyCheckInInProgress = false
        }
    }

    // [Optional] account related
    account = {
        /**
         * [Optional] login with account and password, return any value to indicate success
         * @param account {string}
         * @param pwd {string}
         * @returns {Promise<any>}
         */
        login: async (account, pwd) => {
            let time = Math.floor(Date.now() / 1000)
            let res = await this.post(
                `${this.baseUrl}/login`,
                `username=${encodeURIComponent(account)}&password=${encodeURIComponent(pwd)}`
            )
            let json = JSON.parse(res)
            if (json.uid) {
                this.saveData("uid", json.uid)
            }
            return "ok"
        },

        /**
         * logout function, clear account related data
         */
        logout: () => {
            for (let url of JM.apiDomains) {
                Network.deleteCookies(url)
            }
        },

        // {string?} - register url
        registerWebsite: null
    }

    // 推荐类栏目（策划组，如 推薦本本 / 去碼&全彩化）：
    // 先按已知候选接口逐个试（谁返回条目就记住谁），都不行再退回首页快照（每组 30 条）。
    extractList(data) {
        if (!data) return []
        if (Array.isArray(data)) return data
        if (Array.isArray(data.content)) return data.content
        if (Array.isArray(data.list)) return data.list
        if (Array.isArray(data.data)) return data.data
        return []
    }

    promotePathCandidates(id) {
        return [
            `/categories/filter?o=mr&c=${id}`,
            `/promote?id=${id}`,
            `/promote/list?id=${id}`,
            `/promote/detail?id=${id}`,
        ]
    }

    // 策划组没有分页接口（/promote 对 page / id / filter_val 一律返回同样的 8 个块），
    // 实测搜索的首条正好等于这些组的第一条，所以“查看更多”用搜索来实现，可一直翻。
    async loadPromoteSearch(keyword, page) {
        let q = encodeURIComponent(keyword).replace(/%20/g, '+')
        let url = `${this.baseUrl}/search?search_query=${q}&o=mr`
        if (page > 1) url += `&page=${page}`
        let res = await this.get(url)
        let data = JSON.parse(res)
        let total = Number(data.total ?? 0)
        let comics = (data.content ?? []).map((e) => this.parseComic(e))
        return {
            comics: comics,
            maxPage: Math.max(1, Math.ceil(total / 80))
        }
    }

    pickPromoteGroup(groups, id, keyword) {        let group = null
        for (let g of groups) {
            if (`${g.id}` === `${id}`) { group = g; break }
            if (!group && keyword && typeof g.title === 'string' && g.title.indexOf(keyword) >= 0) group = g
        }
        return group
    }

    // 推荐组（策划精选）取数：
    // 先用首页快照算出“指纹”（该组第一条的 id），再拿候选接口去比对——
    // 只有返回里含这条指纹的接口才算这个组的分页入口，避免 c=29 之类碰巧有数据却完全不相干。
    async loadPromoteGroup(id, page, keyword) {
        let snapshot = null
        try {
            let res0 = await this.get(`${this.baseUrl}/promote?page=0`)
            snapshot = this.pickPromoteGroup(JSON.parse(res0), id, keyword)
        } catch (e) { }
        let snapItems = (snapshot && snapshot.content) ? snapshot.content : []
        let fingerprint = snapItems.length > 0 ? `${snapItems[0].id}` : null

        if (page > 1) {
            let saved = this.loadData('promoteApi:' + id)
            if (!saved) return { comics: [], maxPage: 1 }
            try {
                let res = await this.get(`${this.baseUrl}${saved}&page=${page}`)
                let data = JSON.parse(res)
                let list = this.extractList(data).filter((e) => e && e.name !== undefined)
                if (list.length === 0) return { comics: [], maxPage: page - 1 }
                let perPage = saved.indexOf('/categories/filter') >= 0 ? 80 : 30
                let total = Number(data.total ?? 0)
                let maxPage = total > 0
                    ? Math.max(1, Math.ceil(total / perPage))
                    : (list.length >= perPage ? page + 1 : page)
                return { comics: list.map((e) => this.parseComic(e)), maxPage: maxPage }
            } catch (e) {
                return { comics: [], maxPage: page - 1 }
            }
        }

        for (let path of this.promotePathCandidates(id)) {
            try {
                let res = await this.get(`${this.baseUrl}${path}&page=1`)
                let data = JSON.parse(res)
                let list = this.extractList(data).filter((e) => e && e.name !== undefined)
                if (list.length === 0) continue
                let hit = fingerprint ? list.some((e) => `${e.id}` === fingerprint) : true
                if (!hit) continue
                this.saveData('promoteApi:' + id, path)
                let perPage = path.indexOf('/categories/filter') >= 0 ? 80 : 30
                let total = Number(data.total ?? 0)
                let maxPage = total > 0
                    ? Math.max(1, Math.ceil(total / perPage))
                    : (list.length >= perPage ? page + 1 : page)
                return { comics: list.map((e) => this.parseComic(e)), maxPage: maxPage }
            } catch (e) { }
        }

        // 没有一个候选能对上指纹 → 用首页快照（内容一定正确，只有 30 条）
        this.saveData('promoteApi:' + id, null)
        return { comics: snapItems.map((e) => this.parseComic(e)), maxPage: 1 }
    }

    // explore page list
    explore = [
        {
            // 連續更新：等同站內首頁最上方的「連載更新」，按最新排序、可一直翻頁
            title: "連續更新",
            type: "multiPageComicList",
            load: async (page) => {
                let res = await this.get(`${this.baseUrl}/categories/filter?o=mr&c=0&page=${page}`)
                let data = JSON.parse(res)
                let total = data.total ?? 0
                let comics = (data.content ?? []).map((e) => this.parseComic(e))
                return {
                    comics: comics,
                    maxPage: Math.max(1, Math.ceil(total / 80))
                }
            },
        },
        {
            // 韓漫更新：按最新排序的独立栏目（可翻页）
            title: "韓漫更新",
            type: "multiPageComicList",
            load: async (page) => {
                let res = await this.get(`${this.baseUrl}/categories/filter?o=mr&c=hanman&page=${page}`)
                let data = JSON.parse(res)
                let total = data.total ?? 0
                let comics = (data.content ?? []).map((e) => this.parseComic(e))
                return {
                    comics: comics,
                    maxPage: Math.max(1, Math.ceil(total / 80))
                }
            },
        },
        {
            // 推荐本本（首页 promote 组 id=29，首条 = 搜索 C108 的首条）
            title: "推薦本本",
            type: "multiPageComicList",
            load: async (page) => this.loadPromoteSearch("C108", page)
        },
        {
            // 禁漫去码 & 全彩化（首页 promote 组 id=30，首条 = 搜索 去碼 的首条）
            title: "禁漫去碼&全彩化",
            type: "multiPageComicList",
            load: async (page) => this.loadPromoteSearch("去碼", page)
        },
        {
            // 禁漫汉化组：走分类接口，可翻页
            title: "禁漫漢化組",
            type: "multiPageComicList",
            load: async (page) => {
                let res = await this.get(`${this.baseUrl}/categories/filter?o=mr&c=${encodeURIComponent('禁漫漢化組')}&page=${page}`)
                let data = JSON.parse(res)
                let total = data.total ?? 0
                let comics = (data.content ?? []).map((e) => this.parseComic(e))
                return {
                    comics: comics,
                    maxPage: Math.max(1, Math.ceil(total / 80))
                }
            },
        }
    ]

    // categories
    category = {
        /// title of the category page, used to identify the page, it should be unique
        title: "禁漫天堂",
        parts: [
            {
                name: "每週必看",
                type: "fixed",
                categories: ["每週必看"],
                itemType: "category",
            },
            {
                name: "成人A漫",
                type: "fixed",
                categories: ["最新A漫", "同人", "單本", "短篇", "其他類", "韓漫", "美漫", "Cosplay", "3D", "禁漫漢化組"],
                itemType: "category",
                categoryParams: [
                    "0",
                    "doujin",
                    "single",
                    "short",
                    "another",
                    "hanman",
                    "meiman",
                    "another_cosplay",
                    "3D",
                    "禁漫漢化組"
                ],
            },
            {
                name: "主題A漫",
                type: "fixed",
                categories: [
                    '無修正',
                    '劇情向',
                    '青年漫',
                    '校服',
                    '純愛',
                    '人妻',
                    '教師',
                    '百合',
                    'Yaoi',
                    '性轉',
                    'NTR',
                    '女裝',
                    '癡女',
                    '全彩',
                    '女性向',
                    '完結',
                    '純愛',
                    '禁漫漢化組'
                ],
                itemType: "search",
            },
            {
                name: "角色扮演",
                type: "fixed",
                categories: [
                    '御姐',
                    '熟女',
                    '巨乳',
                    '貧乳',
                    '女性支配',
                    '教師',
                    '女僕',
                    '護士',
                    '泳裝',
                    '眼鏡',
                    '連褲襪',
                    '其他制服',
                    '兔女郎'
                ],
                itemType: "search",
            },
            {
                name: "特殊PLAY",
                type: "fixed",
                categories: [
                    '群交',
                    '足交',
                    '束縛',
                    '肛交',
                    '阿黑顏',
                    '藥物',
                    '扶他',
                    '調教',
                    '野外露出',
                    '催眠',
                    '自慰',
                    '觸手',
                    '獸交',
                    '亞人',
                    '怪物女孩',
                    '皮物',
                    'ryona',
                    '騎大車'
                ],
                itemType: "search",
            },
            {
                name: "特殊PLAY",
                type: "fixed",
                categories: ['CG', '重口', '獵奇', '非H', '血腥暴力', '站長推薦'],
                itemType: "search",
            },
        ],
        // enable ranking page
        enableRankingPage: true,
    }

    /// category comic loading related
    categoryComics = {
        /**
         * load comics of a category
         * @param category {string} - category name
         * @param param {string?} - category param
         * @param options {string[]} - options from optionList
         * @param page {number} - page number
         * @returns {Promise<{comics: Comic[], maxPage: number}>}
         */
        load: async (category, param, options, page) => {
            if (category !== "每週必看") {
                param ??= category
                param = encodeURIComponent(param)
                let res = await this.get(`${this.baseUrl}/categories/filter?o=${options[0]}&c=${param}&page=${page}`)
                let data = JSON.parse(res)
                let total = data.total
                let maxPage = Math.ceil(total / 80)
                let comics = data.content.map((e) => this.parseComic(e))
                return {
                    comics: comics,
                    maxPage: maxPage
                }
            } else {
                let res = await this.get(`${this.baseUrl}/week/filter?id=${options[0]}&type=${options[1]}&page=0`)
                let data = JSON.parse(res)
                let comics = data.list.map((e) => this.parseComic(e))
                return {
                    comics: comics,
                    maxPage: 1
                }
            }
        },
        /**
         * [Optional] load options dynamically. If `optionList` is provided, this will be ignored.
         * @param category {string}
         * @param param {string?}
         * @return {Promise<{options: string[], label?: string}[]>} - return a list of option group, each group contains a list of options
         */
        optionLoader: async (category, param) => {
            if (category !== "每週必看") {
                return [
                    {
                        label: "排序",
                        // For a single option, use `-` to separate the value and text, left for value, right for text
                        options: [
                            "mr-最新",
                            "mv-總排行",
                            "mv_m-月排行",
                            "mv_w-周排行",
                            "mv_t-日排行",
                            "mp-最多圖片",
                            "tf-最多喜歡",
                        ],
                    }
                ]
            } else {
                let res = await this.get(`${this.baseUrl}/week`)
                let data = JSON.parse(res)
                let options = []
                for (let e of data["categories"]) {
                    options.push(`${e["id"]}-${e["time"]}`)
                }
                return [
                    {
                        label: "時間",
                        options: options,
                    },
                    {
                        label: "類型",
                        options: [
                          "manga-日漫",
                          "hanman-韓漫",
                          "another-其他",
                        ]
                    }
                ]
            }
        },
        ranking: {
            // For a single option, use `-` to separate the value and text, left for value, right for text
            options: [
                "mv-總排行",
                "mv_m-月排行",
                "mv_w-周排行",
                "mv_t-日排行",
            ],
            /**
             * load ranking comics
             * @param option {string} - option from optionList
             * @param page {number} - page number
             * @returns {Promise<{comics: Comic[], maxPage: number}>}
             */
            load: async (option, page) => {
                return this.categoryComics.load("總排行", "0", [option], page)
            }
        }
    }

    /// search related
    search = {
        /**
         * load search result
         * @param keyword {string}
         * @param options {(string | null)[]} - options from optionList
         * @param page {number}
         * @returns {Promise<{comics: Comic[], maxPage: number}>}
         */
        load: async (keyword, options, page) => {
            keyword = keyword.trim()
            keyword = encodeURIComponent(keyword)
            keyword = keyword.replace(/%20/g, '+')
            let url = `${this.baseUrl}/search?search_query=${keyword}&o=${options[0]}`
            if(page > 1) {
                url += `&page=${page}`
            }
            let res = await this.get(url)
            let data = JSON.parse(res)
            let total = data.total
            let maxPage = Math.ceil(total / 80)
            let comics = data.content.map((e) => this.parseComic(e))
            return {
                comics: comics,
                maxPage: maxPage
            }
        },

        // provide options for search
        optionList: [
            {
                type: "select",
                // For a single option, use `-` to separate the value and text, left for value, right for text
                options: [
                    "mr-最新",
                    "mv-總排行",
                    "mv_m-月排行",
                    "mv_w-周排行",
                    "mv_t-日排行",
                    "mp-最多圖片",
                    "tf-最多喜歡",
                ],
                // option label
                label: "排序",
            }
        ],
    }

    // favorite related
    favorites = {
        multiFolder: true,
        /**
         * add or delete favorite.
         * throw `Login expired` to indicate login expired, App will automatically re-login and re-add/delete favorite
         * @param comicId {string}
         * @param folderId {string}
         * @param isAdding {boolean} - true for add, false for delete
         * @param favoriteId {string?} - [Comic.favoriteId]
         * @returns {Promise<any>} - return any value to indicate success
         */
        addOrDelFavorite: async (comicId, folderId, isAdding, favoriteId) => {
            if (isAdding) {
                await this.post(`${this.baseUrl}/favorite`, `aid=${comicId}`)
                await this.post(`${this.baseUrl}/favorite_folder`, `type=move&folder_id=${folderId}&aid=${comicId}`)
            } else {
                await this.post(`${this.baseUrl}/favorite`, `aid=${comicId}`)
            }
        },
        /**
         * load favorite folders.
         * throw `Login expired` to indicate login expired, App will automatically re-login retry.
         * if comicId is not null, return favorite folders which contains the comic.
         * @param comicId {string?}
         * @returns {Promise<{folders: {[p: string]: string}, favorited: string[]}>} - `folders` is a map of folder id to folder name, `favorited` is a list of folder id which contains the comic
         */
        loadFolders: async (comicId) => {
            let res = await this.get(`${this.baseUrl}/favorite`)
            let folders = {
                "0": this.translate("All")
            }
            let json = JSON.parse(res)
            for (let e of json.folder_list) {
                folders[e.FID.toString()] = e.name
            }
            return {
                folders: folders,
                favorited: []
            }
        },
        /**
         * add a folder
         * @param name {string}
         * @returns {Promise<any>} - return any value to indicate success
         */
        addFolder: async (name) => {
            await this.post(`${this.baseUrl}/favorite_folder`, `type=add&folder_name=${name}`)
        },
        /**
         * delete a folder
         * @param folderId {string}
         * @returns {Promise<void>} - return any value to indicate success
         */
        deleteFolder: async (folderId) => {
            await this.post(`${this.baseUrl}/favorite_folder`, `type=del&folder_id=${folderId}`)
        },
        /**
         * load comics in a folder
         * throw `Login expired` to indicate login expired, App will automatically re-login retry.
         * @param page {number}
         * @param folder {string?} - folder id, null for non-multi-folder
         * @returns {Promise<{comics: Comic[], maxPage: number}>}
         */
        loadComics: async (page, folder) => {
            let order = this.loadSetting('favoriteOrder')
            let res = await this.get(`${this.baseUrl}/favorite?folder_id=${folder}&page=${page}&o=${order}`)
            let json = JSON.parse(res)
            let total = json.total
            let maxPage = Math.ceil(total / 20)
            let comics = json.list.map((e) => this.parseComic(e))
            return {
                comics: comics,
                maxPage: maxPage
            }
        },
        singleFolderForSingleComic: true,
    }

    /// single comic related
    comic = {
        /**
         * load comic info
         * @param id {string}
         * @returns {Promise<ComicDetails>}
         */
        loadInfo: async (id) => {
            if (id.startsWith('jm')) {
                id = id.substring(2)
            }
            let res = await this.get(`${this.baseUrl}/album?id=${id}`);
            let data = JSON.parse(res)
            let author = data.author ?? []
            let works = data.works ?? []
            let actors = data.actors ?? []
            if (!Array.isArray(author)) author = [author]
            if (!Array.isArray(works)) works = [works]
            if (!Array.isArray(actors)) actors = [actors]
            let chapters = new Map()
            let series = []
            for (let g of (data.series ?? [])) {
                if (Array.isArray(g)) series.push(...g)
                else series.push(g)
            }
            series.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
            for(let e of series) {
                if (!e || e.id === undefined || e.id === null) continue
                let title = e.name ?? ''
                title = title.trim()
                if(title.length === 0) {
                    title = `第${e["sort"]}話`
                }
                let id = e.id.toString()
                chapters.set(id, title)
            }
            if(chapters.size === 0) {
                chapters.set(id, '第1話')
            }
            let tags = data.tags ?? []
            let related = (data["related_list"] ?? []).map((e) => new Comic({
                id: e.id.toString(),
                title: e.name,
                subtitle: e.author ?? "",
                cover: this.getCoverUrl(e.id),
                description: e.description ?? ""
            }))
            let updateTimeStamp = data["addtime"];
            let date = new Date(updateTimeStamp * 1000)
            let updateDate = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

            return new ComicDetails({
                title: data.name,
                cover: this.getCoverUrl(id),
                description: data.description,
                likesCount: Number.isFinite(Number(data.likes)) ? Math.floor(Number(data.likes)) : 0,
                chapters: chapters,
                tags: {
                    "Author": author,
                    "Tag": tags,
                    "Work": works,
                    "Actor": actors,
                    "View": data.total_views ? [data.total_views] : [],
                },
                recommend: related,
                isFavorite: data.is_favorite ?? false,
                isLiked: data.liked ?? false,
                updateTime: updateDate,
            })
        },
        /**
         * load images of a chapter
         * @param comicId {string}
         * @param epId {string?}
         * @returns {Promise<{images: string[]}>}
         */
        loadEp: async (comicId, epId) => {
            // 单话本子取章节时 epId 可能是 null，回退用 comicId；两者都试一遍再报错
            let ids = []
            if (epId) ids.push(`${epId}`)
            if (comicId && `${comicId}` !== `${epId}`) ids.push(`${comicId}`)
            let lastError = null
            for (let id of ids) {
                try {
                    let res = await this.get(`${this.baseUrl}/chapter?id=${id}`);
                    let data = JSON.parse(res)
                    let images = (data.images ?? []).map((e) => this.getImageUrl(id, e))
                    if (images.length > 0) {
                        return { images: images }
                    }
                    lastError = `章節 ${id} 沒有圖片`
                } catch (e) {
                    lastError = e
                }
            }
            throw lastError ?? '章節載入失敗'
        },
        /**
         * [Optional] provide configs for an image loading
         * @param url
         * @param comicId
         * @param epId
         * @returns {{} | Promise<{}>}
         */
        onImageLoad: (url, comicId, epId) => {
            const scrambleId = 220980
            let pictureName = "";
            for (let i = url.length - 1; i >= 0; i--) {
                if (url[i] === '/') {
                    pictureName = url.substring(i + 1, url.length - 5);
                    break;
                }
            }
            epId = Number(epId);
            let num = 0
            if(epId < scrambleId) {
                num = 0
            } else if (epId < 268850) {
                num = 10
            } else if (epId > 421926) {
                let str = epId.toString() + pictureName
                let bytes = Convert.encodeUtf8(str)
                let hash = Convert.md5(bytes)
                let hashStr = Convert.hexEncode(hash)
                let charCode = hashStr.charCodeAt(hashStr.length-1)
                let remainder = charCode % 8
                num = remainder * 2 + 2
            } else {
                let str = epId.toString() + pictureName
                let bytes = Convert.encodeUtf8(str)
                let hash = Convert.md5(bytes)
                let hashStr = Convert.hexEncode(hash)
                let charCode = hashStr.charCodeAt(hashStr.length-1)
                let remainder = charCode % 10
                num = remainder * 2 + 2
            }
            if (num <= 1) {
                return {}
            }
            return {
                headers: this.getImgHeaders(),
                // gif 图片不需要修改
                modifyImage: url.endsWith(".gif") ? null : `
                    let modifyImage = (image) => {
                        const num = ${num}
                        let blockSize = Math.floor(image.height / num)
                        let remainder = image.height % num
                        let blocks = []
                        for(let i = 0; i < num; i++) {
                            let start = i * blockSize
                            let end = start + blockSize + (i !== num - 1 ? 0 : remainder)
                            blocks.push({
                                start: start,
                                end: end
                            })
                        }
                        let res = Image.empty(image.width, image.height)
                        let y = 0
                        for(let i = blocks.length - 1; i >= 0; i--) {
                            let block = blocks[i]
                            let currentHeight = block.end - block.start
                            res.fillImageRangeAt(0, y, image, 0, block.start, image.width, currentHeight)
                            y += currentHeight
                        }
                        return res
                    }
                `,
            }
        },
        /**
         * [Optional] provide configs for a thumbnail loading
         * @param url {string}
         * @returns {{}}
         */
        onThumbnailLoad: (url) => {
            return {
                headers: this.getImgHeaders()
            }
        },
        /**
         * [Optional] like or unlike a comic
         * @param id {string}
         * @param isLike {boolean} - true for like, false for unlike
         * @returns {Promise<void>}
         */
        likeComic: async (id, isLike) => {
            let res = await this.post(`${this.baseUrl}/like`, `id=${id}`)
            let json = JSON.parse(res)
            if (json.code !== 200 || json.status === 'error') {
                throw json.msg ?? 'Failed to like/unlike comic'
            }
            return "ok"
        },
        /**
         * [Optional] load comments
         * @param comicId {string}
         * @param subId {string?} - ComicDetails.subId
         * @param page {number}
         * @param replyTo {string?} - commentId to reply, not null when reply to a comment
         * @returns {Promise<{comments: Comment[], maxPage: number?}>}
         */
        loadComments: async (comicId, subId, page, replyTo) => {
            let res = await this.get(`${this.baseUrl}/forum?mode=manhua&aid=${comicId}&page=${page}`)
            let json = JSON.parse(res)
            const pageSize = 6
            return {
                comments: json.list.map((e) => new Comment({
                    avatar: this.getAvatarUrl(e.photo),
                    userName: e.username,
                    time: e.addtime,
                    content: e.content.substring(e.content.indexOf('>') + 1, e.content.lastIndexOf('<')),
                })),
                maxPage: Math.floor(json.total / pageSize) + 1
            }
        },
        /**
         * [Optional] send a comment, return any value to indicate success
         * @param comicId {string}
         * @param subId {string?} - ComicDetails.subId
         * @param content {string}
         * @param replyTo {string?} - commentId to reply, not null when reply to a comment
         * @returns {Promise<any>}
         */
        sendComment: async (comicId, subId, content, replyTo) => {
            let res = await this.post(`${this.baseUrl}/comment`, `aid=${comicId}&comment=${encodeURIComponent(content)}&status=undefined`)
            let json = JSON.parse(res)
            if (json.status === "fail") {
                throw json.msg ?? 'Failed to send comment'
            }
            return "ok"
        },
        // {string?} - regex string, used to identify comic id from user input
        idMatch: "^(\\d+|jm\\d+)$",
        /**
         * [Optional] Handle tag click event
         * @param namespace {string}
         * @param tag {string}
         * @returns {{action: string, keyword: string, param: string?}}
         */
        onClickTag: (namespace, tag) => {
            return {
                action: 'search',
                keyword: tag,
            }
        },
    }


    /*
    [Optional] settings related
    Use this.loadSetting to load setting
    ```
    let setting1Value = this.loadSetting('setting1')
    console.log(setting1Value)
    ```
     */
    settings = {
        refreshDomains: {
            title: "Refresh Domain List",
            type: "callback",
            buttonText: "Refresh",
            callback: () => this.refreshApiDomains(true)
        },
        refreshDomainsOnStart: {
            title: "Refresh Domain List on Startup",
            type: "switch",
            default: true,
        },
        apiDomain: {
            title: "Api Domain",
            type: "select",
            options: [
                {
                    value: '1',
                },
                {
                    value: '2',
                },
                {
                    value: '3',
                },
                {
                    value: '4',
                },
            ],
            default: "1",
        },
        imageStream: {
            title: "Image Stream",
            type: "select",
            options: [
                {
                    value: '1',
                },
                {
                    value: '2',
                },
                {
                    value: '3',
                },
                {
                    value: '4',
                },
            ],
            default: "1",
        },
        favoriteOrder: {
            title: "Favorite Order",
            type: "select",
            options: [
                {
                    value: 'mr',
                    text: 'Add Time',
                },
                {
                    value: 'mp',
                    text: 'Update Time',
                }
            ],
            default: 'mr'
        },
        dailyCheckInTask: {
            title: "Daily Check-in Task",
            type: "switch",
            default: false
        },
        dailyCheckIn: {
            title: "Manual Check-In",
            type: "callback",
            buttonText: "Check-In",
            callback: () => this.dailyCheckIn()
        },
        probePromote: {
            title: "Probe Promote API",
            type: "callback",
            buttonText: "Probe",
            callback: async () => {
                let lines = []
                // 先拿首页快照里 id=29 的组，取它的第一条作为“指纹”
                let fp = null
                try {
                    let res0 = await this.get(`${this.baseUrl}/promote?page=0`)
                    let g = this.pickPromoteGroup(JSON.parse(res0), 29, "本本")
                    if (g && g.content && g.content.length > 0) fp = `${g.content[0].id}`
                } catch (e) { }
                lines.push(`snapshot(29) head=${fp ?? '-'}`)
                let paths = [
                    `/search?search_query=C108&o=mr`,
                    `/search?search_query=C108&o=mr&page=2`,
                    `/search?search_query=${encodeURIComponent('去碼')}&o=mr`,
                    `/promote?page=0`,
                    `/categories/filter?o=mr&c=29&page=1`,
                ]
                for (let p of paths) {
                    try {
                        let res = await this.get(`${this.baseUrl}${p}`)
                        let data = JSON.parse(res)
                        let list = this.extractList(data).filter((e) => e && e.name !== undefined)
                        let total = (data && data.total !== undefined) ? data.total : '-'
                        let head = list.length > 0 ? `${list[0].id}` : '-'
                        let hit = fp && list.length > 0 ? (list.some((e) => `${e.id}` === fp) ? "YES" : "no") : "-"
                        lines.push(`${p}\n  -> n=${list.length} total=${total} head=${head} match=${hit}`)
                    } catch (e) {
                        lines.push(`${p}\n  -> 失败`)
                    }
                }
                UI.showMessage(lines.join('\n'))
            }
        },
    }

    // [Optional] translations for the strings in this config
    translation = {
        'zh_CN': {
            'Refresh Domain List': '刷新域名列表',
            'Refresh': '刷新',
            'Refresh Domain List on Startup': '启动时刷新域名列表',
            'Api Domain': 'Api域名',
            'Image Stream': '图片分流',
            'Favorite Order': '收藏夹排序',
            'Daily Check-in Task': '每日自动签到',
            'Manual Check-In': '手动签到',
            'Check-In': '签到',
            'Add Time': '添加时间',
            'Update Time': '更新时间',
            'All': '全部',
            'Author': '作者',
            'Tag': '标签',
            'Work': '作品',
            'Actor': '角色',
            'View': '浏览量',
        },
        'zh_TW': {
            'Refresh Domain List': '刷新域名列表',
            'Refresh': '刷新',
            'Refresh Domain List on Startup': '啟動時刷新域名列表',
            'Api Domain': 'Api域名',
            'Image Stream': '圖片分流',
            'Favorite Order': '收藏夾排序',
            'Daily Check-in Task': '每日自動簽到',
            'Manual Check-In': '手動簽到',
            'Check-In': '簽到',
            'Add Time': '添加時間',
            'Update Time': '更新時間',
            'All': '全部',
            'Author': '作者',
            'Tag': '標籤',
            'Work': '作品',
            'Actor': '角色',
            'View': '瀏覽量',
        },
    }
}
