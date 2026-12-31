// 거래처 화면 언어 — 한국어 · English · 中文 · 日本語
// 가입한 나라의 말로 먼저 보여 주고(목록에 없는 나라는 영어), 화면에서 바꾼 언어는 계정마다 이 기기에 기억해요.
// 화면은 원래대로 한국어로 만들고, 아래 표(ROWS)에 있는 문구만 화면에 뿌릴 때 바꿔요. 표에 없는 말(상품명 등)은 그대로 나와요.
// 새 문구를 넣으면 ROWS 에 한 줄 더해 주세요. {n} = 숫자, {0}{1} = 아무 말.
// 구글 시트에 저장되는 발주 내용은 언제나 한국어 그대로예요. 관리자 화면(admin.html)에서는 이 파일을 쓰지 않아요.
(function () {
  "use strict";

  // [한국어, English, 中文(번체), 中文(간체), 日本語]
  const ROWS = [
    // ---- 상품 종류 ----
    ["고양이 사인보드", "Cat Signboard", "貓咪告示牌", "猫咪告示牌", "猫のサインボード"],
    ["사인보드", "Signboard", "告示牌", "告示牌", "サインボード"],
    ["마그넷", "Magnet", "磁鐵", "磁铁", "マグネット"],
    ["마우스패드", "Mouse Pad", "滑鼠墊", "鼠标垫", "マウスパッド"],
    ["맥세이프 카드지갑", "MagSafe Card Wallet", "MagSafe 卡夾", "MagSafe 卡包", "MagSafeカードケース"],
    ["맥세이프톡", "MagSafe Phone Grip", "MagSafe 手機支架", "MagSafe 手机支架", "MagSafeスマホグリップ"],
    ["메시지 카드", "Message Card", "留言卡", "留言卡", "メッセージカード"],
    ["스티커", "Sticker", "貼紙", "贴纸", "ステッカー"],
    ["카드 스티커", "Card Sticker", "卡片貼紙", "卡片贴纸", "カードステッカー"],
    ["아크릴 표지판", "Acrylic Sign", "壓克力標示牌", "亚克力标示牌", "アクリルサイン"],
    ["에코백", "Tote Bag", "帆布袋", "帆布袋", "エコバッグ"],
    ["엽서", "Postcard", "明信片", "明信片", "ポストカード"],
    ["키링", "Keyring", "鑰匙圈", "钥匙扣", "キーホルダー"],
    ["포스터", "Poster", "海報", "海报", "ポスター"],
    ["핀 뱃지", "Pin Badge", "胸章", "徽章", "ピンバッジ"],
    ["부적", "Lucky Charm", "符咒", "护身符", "お守り"],
    ["일반", "Standard", "一般", "普通", "通常"],
    ["모션", "Motion", "動態", "动态", "モーション"],
    ["양면", "Double-sided", "雙面", "双面", "両面"],
    ["랜덤팩", "Random Pack", "隨機包", "随机包", "ランダムパック"],
    ["리무버블", "Removable", "可移除", "可移除", "はがせるタイプ"],
    ["A3", "A3", "A3", "A3", "A3"],

    // ---- 나라 ----
    ["대한민국", "Korea", "韓國", "韩国", "韓国"], ["대만", "Taiwan", "台灣", "台湾", "台湾"], ["중국", "China", "中國", "中国", "中国"],
    ["홍콩", "Hong Kong", "香港", "香港", "香港"], ["일본", "Japan", "日本", "日本", "日本"], ["미국", "United States", "美國", "美国", "アメリカ"],
    ["캐나다", "Canada", "加拿大", "加拿大", "カナダ"], ["영국", "United Kingdom", "英國", "英国", "イギリス"], ["프랑스", "France", "法國", "法国", "フランス"],
    ["독일", "Germany", "德國", "德国", "ドイツ"], ["호주", "Australia", "澳洲", "澳大利亚", "オーストラリア"], ["싱가포르", "Singapore", "新加坡", "新加坡", "シンガポール"],
    ["말레이시아", "Malaysia", "馬來西亞", "马来西亚", "マレーシア"], ["인도네시아", "Indonesia", "印尼", "印度尼西亚", "インドネシア"], ["태국", "Thailand", "泰國", "泰国", "タイ"],
    ["베트남", "Vietnam", "越南", "越南", "ベトナム"], ["필리핀", "Philippines", "菲律賓", "菲律宾", "フィリピン"],

    // ---- 상단 · 상품 목록 ----
    ["삼묘상점", "SAMMYO STORE", "SAMMYO STORE", "SAMMYO STORE", "SAMMYO STORE"],
    ["삼묘상점 도매몰", "SAMMYO STORE Wholesale", "SAMMYO STORE 批發商城", "SAMMYO STORE 批发商城", "SAMMYO STORE 卸売モール"],
    ["상품 기준일", "Products updated", "商品更新日", "商品更新日", "商品更新日"],
    ["결제 없이 주문 상품만 선택해 보내주세요", "No online payment. Just select products and send your order", "無需線上付款，選好商品後送出訂單即可", "无需在线付款，选好商品后提交订单即可", "オンライン決済は不要です。商品を選んで注文を送ってください"],
    ["내 발주 내역", "My orders", "我的訂單", "我的订单", "注文履歴"],
    ["상품명 또는 SKU 검색", "Search by product name or SKU", "搜尋商品名稱或 SKU", "搜索商品名称或 SKU", "商品名またはSKUで検索"],
    ["카테고리", "Categories", "分類", "分类", "カテゴリー"],
    ["전체", "All", "全部", "全部", "すべて"],
    ["신상품", "New", "新品", "新品", "新商品"],
    ["인기 상품", "Best sellers", "人氣商品", "人气商品", "人気商品"],
    ["판매량과 고객 만족도가 높은 상품을 추천해 드립니다", "Recommended for strong sales and customer satisfaction", "為您推薦銷量與顧客滿意度高的商品", "为您推荐销量与顾客满意度高的商品", "販売数とお客様満足度の高い商品をおすすめします"],
    ["최소 {n}개", "Min. {n} pcs", "最少 {n} 件", "最少 {n} 件", "最小{n}点"],
    ["이 상품은 {n}개부터 주문할 수 있어요", "Minimum order for this product is {n} pcs", "此商品最少需訂購 {n} 件", "此商品最少需订购 {n} 件", "この商品は{n}点から注文できます"],
    ["최소 수량보다 적게 담긴 상품 {n}종은 최소 수량으로 맞췄어요", "{n} items were raised to their minimum order quantity", "{n} 種商品已調整為最少訂購數量", "{n} 种商品已调整为最少订购数量", "{n}種の商品を最小注文数に合わせました"],
    ["최소 수량보다 적은 상품이 있어요. 새로고침한 뒤 다시 확인해 주세요 ({0})", "Some items are below the minimum order quantity. Please refresh and check again ({0})", "部分商品低於最少訂購數量，請重新整理後再確認（{0}）", "部分商品低于最少订购数量，请刷新后再确认（{0}）", "最小注文数に満たない商品があります。再読み込みして確認してください（{0}）"],
    ["{n}개 상품", "{n} products", "{n} 件商品", "{n} 件商品", "{n}点の商品"],
    ["조건에 맞는 상품이 없습니다.", "No matching products.", "沒有符合條件的商品。", "没有符合条件的商品。", "条件に合う商品がありません。"],
    ["지금 주문할 수 있는 상품을 준비하고 있어요.", "Products are being prepared. Please check back soon.", "商品準備中，請稍後再試。", "商品准备中，请稍后再试。", "商品を準備中です。しばらくしてからもう一度ご確認ください。"],
    ["소비자가", "Retail", "零售價", "零售价", "小売価格"],
    ["사입가", "Wholesale", "批發價", "批发价", "卸価格"],
    ["단가", "Unit price", "單價", "单价", "単価"],
    ["소비자가의 {n}%", "{n}% of retail", "零售價的 {n}%", "零售价的 {n}%", "小売価格の{n}%"],
    ["가격 문의", "Price on request", "價格請洽詢", "价格请咨询", "価格はお問い合わせください"],
    ["문의", "Ask", "洽詢", "咨询", "お問い合わせ"],
    ["{0} + 문의", "{0} + on request", "{0} + 洽詢", "{0} + 咨询", "{0} + お問い合わせ分"],
    ["{0} 크게 보기", "Enlarge {0}", "放大檢視 {0}", "放大查看 {0}", "{0}を拡大"],
    ["{0} 수량", "Quantity of {0}", "{0} 數量", "{0} 数量", "{0}の数量"],
    ["{0} 삭제", "Remove {0}", "刪除 {0}", "删除 {0}", "{0}を削除"],
    ["빼기", "Remove", "減少", "减少", "減らす"],
    ["더하기", "Add", "增加", "增加", "増やす"],
    ["맨 위로", "Back to top", "回到頂端", "回到顶部", "ページ上部へ"],
    ["닫기", "Close", "關閉", "关闭", "閉じる"],
    ["해당 상품 자세히 보기", "View product details", "查看商品詳情", "查看商品详情", "商品の詳細を見る"],

    // ---- 모든 한국 제품 보기 ----
    ["모든 한국 제품 보기", "View all Korean products", "查看所有韓國商品", "查看所有韩国商品", "韓国の全商品を見る"],
    ["모든 한국 제품", "All Korean products", "所有韓國商品", "所有韩国商品", "韓国の全商品"],
    ["주문 화면으로", "Back to ordering", "返回訂購頁面", "返回订购页面", "注文画面へ戻る"],
    ["← 주문 화면으로", "← Back to ordering", "← 返回訂購頁面", "← 返回订购页面", "← 注文画面へ戻る"],
    ["둘러보기 전용 화면이에요. 여기서는 주문할 수 없어요.", "This page is for browsing only. You cannot place orders here.", "此頁面僅供瀏覽，無法在此下單。", "此页面仅供浏览，无法在此下单。", "このページは閲覧専用です。ここでは注文できません。"],
    ["한국에서 판매하는 모든 제품이에요. 한국어로 된 제품이 많아요. 구매를 원하는 제품이 있으면 채팅이나 메일로 문의해 주세요.", "These are all the products we sell in Korea. Many of them have Korean text. If you would like to buy any of them, please contact us by chat or email.", "這裡是我們在韓國銷售的所有商品，其中許多商品印有韓文。若有想購買的商品，請透過聊天或電子郵件與我們聯絡。", "这里是我们在韩国销售的所有商品，其中许多商品印有韩文。若有想购买的商品，请通过聊天或电子邮件与我们联系。", "韓国で販売している全商品です。韓国語が入った商品が多く含まれます。購入をご希望の商品がございましたら、チャットまたはメールでお問い合わせください。"],
    ["채팅으로 문의하기", "Ask by chat", "聊天洽詢", "聊天咨询", "チャットで問い合わせる"],
    ["메일 문의", "Email us", "電子郵件洽詢", "邮件咨询", "メールで問い合わせる"],
    ["주문 가능", "Available to order", "可訂購", "可订购", "注文可能"],
    ["불러오는 중…", "Loading…", "載入中…", "加载中…", "読み込み中…"],
    ["다시 불러오기", "Try again", "重新載入", "重新加载", "再読み込み"],
    ["제품 목록을 준비하고 있어요. 잠시 뒤에 다시 열어 주세요", "The product list is being prepared. Please try again shortly", "商品清單準備中，請稍後再試", "商品列表准备中，请稍后再试", "商品リストを準備中です。しばらくしてからもう一度お試しください"],

    // ---- 채팅 문의 ----
    ["채팅 문의", "Chat with us", "聊天洽詢", "聊天咨询", "チャットで相談"],
    ["삼묘상점 채팅 문의", "Chat with SAMMYO STORE", "SAMMYO STORE 聊天洽詢", "SAMMYO STORE 聊天咨询", "SAMMYO STORE チャット"],
    ["상품 · 구매 문의를 남겨 주시면 답해 드려요", "Leave a question about products or orders and we will reply", "歡迎留言詢問商品或訂購事宜，我們會回覆您", "欢迎留言咨询商品或订购事宜，我们会回复您", "商品やご購入についてのご質問に返信いたします"],
    ["무엇이든 편하게 물어보세요", "Ask us anything", "有任何問題都歡迎詢問", "有任何问题都欢迎咨询", "お気軽にご質問ください"],
    ["한국 제품 구매 문의도 여기로 남겨 주세요. 답이 오면 오른쪽 아래 버튼에 숫자가 떠요.", "You can also ask about buying Korean products here. When we reply, a number appears on the button at the bottom right.", "也可在此洽詢購買韓國商品。收到回覆時，右下角的按鈕會顯示數字。", "也可在此咨询购买韩国商品。收到回复时，右下角的按钮会显示数字。", "韓国商品の購入についてもこちらへどうぞ。返信が届くと、右下のボタンに数字が表示されます。"],
    ["메시지를 입력하세요", "Type a message", "請輸入訊息", "请输入消息", "メッセージを入力"],
    ["메시지", "Message", "訊息", "消息", "メッセージ"],
    ["보내기", "Send", "傳送", "发送", "送信"],
    ["사진 보내기", "Send photos", "傳送照片", "发送照片", "写真を送る"],
    ["사진 보내기 (여러 장 · 붙여넣기 · 끌어다 놓기도 돼요)", "Send photos (you can also paste or drag several at once)", "傳送照片（可多張，也可貼上或拖曳）", "发送照片（可多张，也可粘贴或拖拽）", "写真を送る（複数枚・貼り付け・ドラッグも可能）"],
    ["사진 빼기", "Remove photo", "移除照片", "移除照片", "写真を外す"],
    ["사진 크게 보기", "Enlarge photo", "放大照片", "放大照片", "写真を拡大"],
    ["사진을 불러오지 못했어요", "Could not load the photo", "無法載入照片", "无法加载照片", "写真を読み込めませんでした"],
    ["사진은 한 번에 {n}장까지 보낼 수 있어요", "You can send up to {n} photos at a time", "一次最多可傳送 {n} 張照片", "一次最多可发送 {n} 张照片", "写真は一度に{n}枚まで送れます"],
    ["열 수 없는 사진이에요. JPG나 PNG로 보내 주세요", "This photo cannot be opened. Please send a JPG or PNG", "無法開啟此照片，請使用 JPG 或 PNG", "无法打开此照片，请使用 JPG 或 PNG", "この写真は開けません。JPGまたはPNGで送ってください"],
    ["사진이 너무 커요", "The photo is too large", "照片檔案過大", "照片文件过大", "写真のサイズが大きすぎます"],
    ["메시지를 너무 많이 보냈어요. 잠시 뒤에 다시 보내 주세요", "Too many messages. Please try again in a moment", "傳送的訊息過多，請稍後再試", "发送的消息过多，请稍后再试", "メッセージが多すぎます。しばらくしてからもう一度お送りください"],
    ["채팅을 준비하고 있어요. 잠시 뒤에 다시 시도해 주세요", "Chat is being prepared. Please try again shortly", "聊天功能準備中，請稍後再試", "聊天功能准备中，请稍后再试", "チャットを準備中です。しばらくしてからもう一度お試しください"],
    ["삼묘상점에서 답장이 왔어요", "You have a reply from SAMMYO STORE", "SAMMYO STORE 已回覆您", "SAMMYO STORE 已回复您", "SAMMYO STOREから返信が届きました"],
    ["아직 안 읽었어요", "Not read yet", "尚未讀取", "尚未读取", "未読です"],
    ["알림음", "Notification sound", "提示音", "提示音", "通知音"],
    ["새 메시지 알림음 켜짐", "New message sound: on", "新訊息提示音：開", "新消息提示音：开", "新着メッセージ音：オン"],
    ["새 메시지 알림음 꺼짐", "New message sound: off", "新訊息提示音：關", "新消息提示音：关", "新着メッセージ音：オフ"],

    // ---- 주문 목록 (장바구니) ----
    ["주문 목록", "Order list", "訂購清單", "订购清单", "注文リスト"],
    ["전체 비우기", "Clear all", "全部清空", "全部清空", "すべて空にする"],
    ["수정 그만두기", "Stop editing", "取消修改", "取消修改", "変更をやめる"],
    ["품목 / 수량", "Items / Qty", "品項 / 數量", "品项 / 数量", "品目 / 数量"],
    ["소비자가 합계", "Retail total", "零售價合計", "零售价合计", "小売価格合計"],
    ["총 수량", "Total quantity", "總數量", "总数量", "合計数量"],
    ["{0} 소계 : {n}개", "{0} subtotal: {n} pcs", "{0} 小計：{n} 件", "{0} 小计：{n} 件", "{0} 小計：{n}点"],
    ["─ 주문 상품 (상품명 / 수량) ─", "─ Items (product / qty) ─", "─ 訂購商品（商品名稱 / 數量）─", "─ 订购商品（商品名称 / 数量）─", "─ 注文商品（商品名 / 数量）─"],
    ["총 합계", "Total", "總計", "总计", "合計"],
    ["총 합계 (사입가)", "Total (wholesale)", "總計（批發價）", "总计（批发价）", "合計（卸価格）"],
    ["총 합계(사입가)", "Total (wholesale)", "總計（批發價）", "总计（批发价）", "合計（卸価格）"],
    ["상품명", "Product", "商品名稱", "商品名称", "商品名"],
    ["수량", "Qty", "數量", "数量", "数量"],
    ["합계", "Amount", "金額", "金额", "金額"],
    ["{0} 소계", "{0} subtotal", "{0} 小計", "{0} 小计", "{0} 小計"],
    ["{0} 소계 : {1} ({n}개)", "{0} subtotal: {1} ({n} pcs)", "{0} 小計：{1}（{n} 件）", "{0} 小计：{1}（{n} 件）", "{0} 小計：{1}（{n}点）"],
    ["금액 단위: 원", "Currency: KRW (₩)", "金額單位：韓元 (₩)", "金额单位：韩元 (₩)", "金額単位：ウォン (₩)"],
    ["금액 단위: 달러 ($)", "Currency: USD ($)", "金額單位：美元 ($)", "金额单位：美元 ($)", "金額単位：米ドル ($)"],
    ["수량 단위: 개", "Quantity: pieces", "數量單位：件", "数量单位：件", "数量単位：点"],
    ["주문할 상품의 수량을 입력해 주세요", "Enter quantities for the products you want to order", "請輸入要訂購的商品數量", "请输入要订购的商品数量", "注文する商品の数量を入力してください"],
    ["최소 주문 금액은 {0}입니다 ({1} 부족)", "The minimum order is {0} ({1} short)", "最低訂購金額為 {0}（還差 {1}）", "最低订购金额为 {0}（还差 {1}）", "最低注文金額は{0}です（あと{1}）"],
    ["최소 주문 금액은 {0}입니다", "The minimum order is {0}", "最低訂購金額為 {0}", "最低订购金额为 {0}", "最低注文金額は{0}です"],
    ["{n}종 / {n}개", "{n} items / {n} pcs", "{n} 種 / {n} 件", "{n} 种 / {n} 件", "{n}種 / {n}点"],
    ["{n}종 {n}개", "{n} items, {n} pcs", "{n} 種 {n} 件", "{n} 种 {n} 件", "{n}種 {n}点"],
    ["총 {n}종 {n}개", "{n} items, {n} pcs in total", "共 {n} 種 {n} 件", "共 {n} 种 {n} 件", "合計 {n}種 {n}点"],
    ["총 {n}개", "{n} pcs in total", "共 {n} 件", "共 {n} 件", "合計 {n}点"],
    ["{0}   {n}종", "{0}   {n} items", "{0}   {n} 種", "{0}   {n} 种", "{0}   {n}種"],
    ["{n}종", "{n} items", "{n} 種", "{n} 种", "{n}種"],
    ["{n}개", "{n} pcs", "{n} 件", "{n} 件", "{n}点"],
    ["개", " pcs", " 件", " 件", "点"],
    ["{n}건", "{n}", "{n} 筆", "{n} 笔", "{n}件"],
    ["주문 목록을 모두 비울까요?", "Clear the whole order list?", "要清空整個訂購清單嗎？", "要清空整个订购清单吗？", "注文リストをすべて空にしますか？"],

    // ---- 주문 정보 ----
    ["주문 정보", "Order details", "訂單資訊", "订单信息", "注文情報"],
    ["주문 요약", "Order summary", "訂單摘要", "订单摘要", "注文概要"],
    ["업체명 *", "Company name *", "公司名稱 *", "公司名称 *", "会社名・店舗名 *"],
    ["담당자 *", "Contact person *", "聯絡人 *", "联系人 *", "ご担当者名 *"],
    ["연락처 *", "Phone *", "聯絡電話 *", "联系电话 *", "電話番号 *"],
    ["업체명", "Company name", "公司名稱", "公司名称", "会社名・店舗名"],
    ["담당자", "Contact person", "聯絡人", "联系人", "ご担当者名"],
    ["연락처", "Phone", "聯絡電話", "联系电话", "電話番号"],
    ["배송지점", "Delivery location", "收貨地點", "收货地点", "お届け先"],
    ["주문 내용", "Order type", "訂單類型", "订单类型", "注文種別"],
    ["일반 발주", "Regular order", "一般訂單", "普通订单", "通常注文"],
    ["오픈 물량", "New store opening", "新店開幕", "新店开业", "新店オープン分"],
    ["오픈 물량 ({0})", "New store opening ({0})", "新店開幕（{0}）", "新店开业（{0}）", "新店オープン分（{0}）"],
    ["오픈 지점명 *", "New store name *", "新店名稱 *", "新店名称 *", "オープン店舗名 *"],
    ["희망 출고일", "Preferred ship date", "希望出貨日", "期望发货日", "希望出荷日"],
    ["요청사항", "Notes", "備註", "备注", "ご要望"],
    ["임시 저장", "Save draft", "暫存", "暂存", "一時保存"],
    ["주문서 만들기", "Review order", "建立訂單", "生成订单", "注文書を作成"],
    ["창을 닫으면 자동으로 로그아웃되고 담은 상품도 사라져요. 나중에 이어서 고르려면", "Closing this window signs you out and clears your list. To continue later, press", "關閉視窗後會自動登出，已選商品也會清空。若要稍後繼續，請按", "关闭窗口后会自动退出登录，已选商品也会清空。如需稍后继续，请点击", "ウィンドウを閉じると自動的にログアウトし、選んだ商品も消えます。あとで続ける場合は"],
    ["을 눌러 주세요.", ".", "。", "。", "を押してください。"],
    ["담은 상품은 이 기기에 남아 있어요. 다른 기기에서도 이어서 고르려면", "Your list stays on this device. To continue on another device, press", "已選商品會保留在此裝置上。若要在其他裝置繼續，請按", "已选商品会保留在此设备上。如需在其他设备继续，请点击", "選んだ商品はこの端末に残ります。別の端末で続ける場合は"],
    ["임시 저장됨", "Draft saved", "已暫存", "已暂存", "一時保存済み"],
    ["상품을 더 고른 뒤에는 다시", "After adding more products, press again:", "繼續選購後，請再次按", "继续选购后，请再次点击", "商品を追加したら、もう一度"],

    // ---- 주문서 창 ----
    ["주문서", "Order sheet", "訂購單", "订购单", "注文書"],
    ["내용을 확인한 뒤", "Check the details, then press", "確認內容後，請按", "确认内容后，请点击", "内容を確認して"],
    ["를 눌러 주세요. 복사하거나 엑셀 파일로 저장해 보관할 수도 있어요.", ". You can also copy it or save it as an Excel file.", "。您也可以複製或存成 Excel 檔案。", "。您也可以复制或保存为 Excel 文件。", "を押してください。コピーやExcelファイルでの保存もできます。"],
    ["를 눌러 주세요.", ".", "。", "。", "を押してください。"],
    ["발주하기", "Place order", "送出訂單", "提交订单", "注文する"],
    ["주문서 복사", "Copy", "複製訂單", "复制订单", "注文書をコピー"],
    ["엑셀 내보내기", "Export to Excel", "匯出 Excel", "导出 Excel", "Excelで保存"],
    ["발주가 접수됐어요", "Order received", "訂單已送出", "订单已提交", "注文を受け付けました"],
    ["삼묘상점에서 확인한 뒤 연락드릴게요.", "SAMMYO STORE will review it and contact you.", "SAMMYO STORE 確認後會與您聯絡。", "SAMMYO STORE 确认后会与您联系。", "SAMMYO STOREが確認後、ご連絡いたします。"],
    ["발주 내역 보기", "View orders", "查看訂單", "查看订单", "注文履歴を見る"],
    ["확인", "OK", "確定", "确定", "OK"],
    ["발주번호", "Order No.", "訂單編號", "订单编号", "注文番号"],
    ["발주번호 {0}", "Order No. {0}", "訂單編號 {0}", "订单编号 {0}", "注文番号 {0}"],

    // ---- 알림 ----
    ["주문할 상품을 먼저 선택해 주세요", "Please select products first", "請先選擇要訂購的商品", "请先选择要订购的商品", "先に注文する商品を選んでください"],
    ["주문서를 복사했어요", "Order copied", "已複製訂單", "已复制订单", "注文書をコピーしました"],
    ["복사에 실패했어요. 직접 선택해 복사해 주세요", "Copy failed. Please select the text and copy it", "複製失敗，請手動選取後複製", "复制失败，请手动选择后复制", "コピーできませんでした。直接選択してコピーしてください"],
    ["만드는 중…", "Creating…", "製作中…", "生成中…", "作成中…"],
    ["엑셀 파일로 저장했어요", "Saved as an Excel file", "已存成 Excel 檔案", "已保存为 Excel 文件", "Excelファイルに保存しました"],
    ["파일을 만들지 못했어요. 잠시 후 다시 시도해 주세요", "Could not create the file. Please try again later", "無法建立檔案，請稍後再試", "无法生成文件，请稍后再试", "ファイルを作成できませんでした。しばらくしてからもう一度お試しください"],
    ["엑셀 파일을 만들지 못했어요", "Could not create the Excel file", "無法建立 Excel 檔案", "无法生成 Excel 文件", "Excelファイルを作成できませんでした"],
    ["보내는 중…", "Sending…", "傳送中…", "提交中…", "送信中…"],
    ["발주하는 중…", "Placing order…", "訂單送出中…", "订单提交中…", "注文を送信中…"],
    ["저장 중…", "Saving…", "儲存中…", "保存中…", "保存中…"],
    ["확인 중…", "Checking…", "確認中…", "确认中…", "確認中…"],
    ["보내지 못했어요. 잠시 후 다시 시도해 주세요", "Could not send. Please try again later", "傳送失敗，請稍後再試", "提交失败，请稍后再试", "送信できませんでした。しばらくしてからもう一度お試しください"],
    ["발주하지 못했어요. 잠시 후 다시 시도해 주세요", "Could not place the order. Please try again later", "訂單送出失敗，請稍後再試", "订单提交失败，请稍后再试", "注文できませんでした。しばらくしてからもう一度お試しください"],
    ["담은 상품이 없어요", "Your order list is empty", "尚未選擇商品", "尚未选择商品", "商品が選ばれていません"],
    ["임시 저장했어요. 다음에 로그인하면 이어서 고를 수 있어요", "Draft saved. You can continue next time you sign in", "已暫存，下次登入後可繼續選購", "已暂存，下次登录后可继续选购", "一時保存しました。次回ログイン時に続きから選べます"],
    ["임시 저장하지 못했어요", "Could not save the draft", "暫存失敗", "暂存失败", "一時保存できませんでした"],
    ["임시 저장한 상품 {n}종을 불러왔어요", "Loaded {n} items from your draft", "已載入暫存的 {n} 種商品", "已载入暂存的 {n} 种商品", "一時保存した商品{n}種を読み込みました"],
    ["임시 저장한 상품 {n}종을 불러왔어요 (판매가 끝난 {n}종은 빠졌어요)", "Loaded {n} items from your draft ({n} no longer available)", "已載入暫存的 {n} 種商品（{n} 種已停售，未載入）", "已载入暂存的 {n} 种商品（{n} 种已停售，未载入）", "一時保存した商品{n}種を読み込みました（販売終了の{n}種は除外）"],
    ["판매가 끝난 상품 {n}종은 빠졌어요", "{n} items are no longer available and were removed", "{n} 種已停售的商品已移除", "{n} 种已停售的商品已移除", "販売終了の商品{n}種は除外しました"],

    // ---- 발주 수정 ----
    ["발주번호 {0} 수정 요청", "Change request for order No. {0}", "訂單編號 {0} 修改申請", "订单编号 {0} 修改申请", "注文番号 {0} の変更依頼"],
    ["발주번호 {0} 수정 중", "Editing order No. {0}", "正在修改訂單編號 {0}", "正在修改订单编号 {0}", "注文番号 {0} を変更中"],
    ["이미 확인된 발주예요. 상품을 고친 뒤 보내면 삼묘상점이 확인하고 반영해요.", "This order is already confirmed. Send your changes and SAMMYO STORE will review and apply them.", "此訂單已確認。修改後送出，SAMMYO STORE 確認後會套用。", "此订单已确认。修改后提交，SAMMYO STORE 确认后会生效。", "この注文は確認済みです。変更を送信すると、SAMMYO STOREが確認して反映します。"],
    ["아직 확인 전이라 보내는 즉시 발주가 바뀌어요.", "This order is not confirmed yet, so your changes apply as soon as you send them.", "此訂單尚未確認，送出後會立即更新。", "此订单尚未确认，提交后会立即更新。", "まだ確認前のため、送信するとすぐに注文が変更されます。"],
    ["수정 요청서 만들기", "Review change request", "建立修改申請", "生成修改申请", "変更依頼書を作成"],
    ["수정한 주문서 만들기", "Review changes", "建立修改後的訂單", "生成修改后的订单", "変更後の注文書を作成"],
    ["수정 요청 보내기", "Send change request", "送出修改申請", "提交修改申请", "変更依頼を送る"],
    ["수정 저장하기", "Save changes", "儲存修改", "保存修改", "変更を保存"],
    ["수정을 그만둘까요? 고친 내용은 저장되지 않아요.", "Stop editing? Your changes will not be saved.", "要取消修改嗎？修改內容不會儲存。", "要取消修改吗？修改内容不会保存。", "変更をやめますか？変更内容は保存されません。"],
    ["발주를 수정했어요", "Order updated", "訂單已修改", "订单已修改", "注文を変更しました"],
    ["수정 요청을 보냈어요", "Change request sent", "已送出修改申請", "已提交修改申请", "変更依頼を送りました"],
    ["삼묘상점이 확인하고 반영하면 발주 내역에서 바뀐 주문서를 볼 수 있어요.", "Once SAMMYO STORE applies it, you can see the updated order in My orders.", "SAMMYO STORE 確認並套用後，可在「我的訂單」查看更新後的訂單。", "SAMMYO STORE 确认并生效后，可在“我的订单”查看更新后的订单。", "SAMMYO STOREが反映すると、注文履歴で変更後の注文書を確認できます。"],

    // ---- 내 발주 내역 ----
    ["삼묘상점 내 발주 내역", "SAMMYO STORE - My orders", "SAMMYO STORE - 我的訂單", "SAMMYO STORE - 我的订单", "SAMMYO STORE - 注文履歴"],
    ["보낸 발주가 잘 접수됐는지, 언제 발송됐는지 확인할 수 있어요", "Check whether your orders were received and when they shipped", "可查看訂單是否已受理及出貨時間", "可查看订单是否已受理及发货时间", "注文の受付状況と発送日を確認できます"],
    ["새로고침", "Refresh", "重新整理", "刷新", "更新"],
    ["‹ 주문하기", "‹ Shop", "‹ 訂購商品", "‹ 订购商品", "‹ 注文画面"],
    ["전체 발주", "All orders", "全部訂單", "全部订单", "すべての注文"],
    ["처리 중", "In progress", "處理中", "处理中", "処理中"],
    ["발송 완료", "Shipped", "已出貨", "已发货", "発送済み"],
    ["확인 전", "Pending", "待確認", "待确认", "確認待ち"],
    // ---- 나눠서 출고 ----
    ["일부 출고", "Partially shipped", "部分出貨", "部分发货", "一部発送"],
    ["{n}차 출고", "Shipment {n}", "第 {n} 次出貨", "第 {n} 次发货", "第{n}回発送"],
    ["출고 취소", "Canceled", "已取消", "已取消", "取り消し"],
    ["남은 수량", "Remaining", "剩餘數量", "剩余数量", "残り数量"],
    ["상품 보기", "View items", "查看商品", "查看商品", "商品を見る"],
    ["운송장 번호 복사", "Copy tracking number", "複製運單號碼", "复制运单号", "送り状番号をコピー"],
    ["운송장 번호를 복사했어요", "Tracking number copied", "已複製運單號碼", "已复制运单号", "送り状番号をコピーしました"],
    ["복사하지 못했어요", "Could not copy", "無法複製", "无法复制", "コピーできませんでした"],
    ["로젠택배", "Logen", "Logen", "Logen", "ロジェン宅配"],
    ["CJ대한통운", "CJ Logistics", "CJ Logistics", "CJ Logistics", "CJ大韓通運"],
    ["한진택배", "Hanjin", "Hanjin", "Hanjin", "韓進宅配"],
    ["롯데택배", "Lotte Global Logistics", "Lotte Global Logistics", "Lotte Global Logistics", "ロッテ宅配"],
    ["우체국택배", "Korea Post", "韓國郵政", "韩国邮政", "韓国郵便局"],
    ["이미 출고한 수량보다 적게 바꿀 수 없어요", "Quantities cannot be lower than what has already shipped", "數量不可少於已出貨數量", "数量不可少于已发货数量", "発送済みの数量より少なくすることはできません"],
    ["확인 완료", "Confirmed", "已確認", "已确认", "確認済み"],
    ["접수됨 · 확인 전", "Received · Pending", "已受理 · 待確認", "已受理 · 待确认", "受付済み · 確認待ち"],
    ["수정 요청", "Change requested", "修改申請中", "修改申请中", "変更依頼中"],
    ["상태", "Status", "狀態", "状态", "状態"],
    ["발주번호 · 담당자 검색", "Search order No. or contact", "搜尋訂單編號或聯絡人", "搜索订单编号或联系人", "注文番号・担当者で検索"],
    ["왼쪽에서 발주를 선택하면", "Select an order from the list", "從清單選擇訂單後", "从列表选择订单后", "一覧から注文を選ぶと"],
    ["주문 내용이 여기에 보여요", "to see its details here", "即可在此查看內容", "即可在此查看内容", "ここに内容が表示されます"],
    ["← 목록", "← List", "← 清單", "← 列表", "← 一覧"],
    ["수정하기", "Edit", "修改", "修改", "変更する"],
    ["수정 요청하기", "Request changes", "申請修改", "申请修改", "変更を依頼"],
    ["수정 요청 다시 하기", "Update request", "重新申請修改", "重新申请修改", "変更を再依頼"],
    ["엑셀 저장", "Save Excel", "存成 Excel", "保存 Excel", "Excel保存"],
    ["주문서 출력", "Print", "列印訂單", "打印订单", "注文書を印刷"],
    ["발주 {n}건을 불러왔어요", "Loaded {n} orders", "已載入 {n} 筆訂單", "已载入 {n} 笔订单", "注文{n}件を読み込みました"],
    ["오늘", "Today", "今天", "今天", "今日"],
    ["조건에 맞는 발주가 없어요", "No matching orders", "沒有符合條件的訂單", "没有符合条件的订单", "条件に合う注文がありません"],
    ["아직 보낸 발주가 없어요", "You have no orders yet", "尚無訂單", "暂无订单", "まだ注文がありません"],
    ["{0} 삼묘상점 발송", "Shipped by SAMMYO STORE {0}", "SAMMYO STORE 出貨 {0}", "SAMMYO STORE 发货 {0}", "{0} SAMMYO STORE 発送"],
    ["{0} 삼묘상점 확인", "Confirmed by SAMMYO STORE {0}", "SAMMYO STORE 確認 {0}", "SAMMYO STORE 确认 {0}", "{0} SAMMYO STORE 確認"],
    ["삼묘상점이 확인하고 반영하면 아래 주문서가 바뀌어요.", "The order below will change once SAMMYO STORE applies it.", "SAMMYO STORE 確認並套用後，下方訂單會更新。", "SAMMYO STORE 确认并生效后，下方订单会更新。", "SAMMYO STOREが反映すると、下の注文書が変わります。"],
    ["수정 요청이 반영됐어요", "Your change request was applied", "修改申請已套用", "修改申请已生效", "変更依頼が反映されました"],
    ["수정 요청이 반영되지 않았어요", "Your change request was not applied", "修改申請未獲套用", "修改申请未生效", "変更依頼は反映されませんでした"],
    ["자세한 내용은 삼묘상점에 문의해 주세요.", "Please contact SAMMYO STORE for details.", "詳情請與 SAMMYO STORE 聯絡。", "详情请联系 SAMMYO STORE。", "詳しくはSAMMYO STOREまでお問い合わせください。"],
    ["추가", "Added", "新增", "新增", "追加"],
    ["바뀐 내용이 없어요", "No changes", "沒有變更", "没有变更", "変更はありません"],
    ["{0} →", "{0} →", "{0} →", "{0} →", "{0} →"],

    // ---- 주문서 문서 · 엑셀 ----
    ["사입 주문서", "Purchase Order", "訂購單", "订购单", "注文書"],
    ["[{0} 사입 주문서]", "[{0} Purchase Order]", "[{0} 訂購單]", "[{0} 订购单]", "[{0} 注文書]"],
    ["사입주문_{0}_{1}", "Order_{0}_{1}", "訂單_{0}_{1}", "订单_{0}_{1}", "注文書_{0}_{1}"],
    ["주문일시 {0}", "Ordered {0}", "訂購時間 {0}", "订购时间 {0}", "注文日時 {0}"],
    ["수정 {0}", "Edited {0}", "修改 {0}", "修改 {0}", "変更 {0}"],
    ["주문일시: {0}", "Ordered: {0}", "訂購時間：{0}", "订购时间：{0}", "注文日時：{0}"],
    ["업체명: {0}", "Company name: {0}", "公司名稱：{0}", "公司名称：{0}", "会社名・店舗名：{0}"],
    ["담당자: {0}", "Contact person: {0}", "聯絡人：{0}", "联系人：{0}", "ご担当者名：{0}"],
    ["발주번호: {0}", "Order No.: {0}", "訂單編號：{0}", "订单编号：{0}", "注文番号：{0}"],
    ["배송지점: {0}", "Delivery location: {0}", "收貨地點：{0}", "收货地点：{0}", "お届け先：{0}"],
    ["주문 내용: {0}", "Order type: {0}", "訂單類型：{0}", "订单类型：{0}", "注文種別：{0}"],
    ["희망 출고일: {0}", "Preferred ship date: {0}", "希望出貨日：{0}", "期望发货日：{0}", "希望出荷日：{0}"],
    ["요청사항: {0}", "Notes: {0}", "備註：{0}", "备注：{0}", "ご要望：{0}"],
    ["─ 주문 상품 (상품명 / 소비자가 / {0} / 수량 / 합계) ─", "─ Items (product / retail / {0} / qty / amount) ─", "─ 訂購商品（商品名稱 / 零售價 / {0} / 數量 / 金額）─", "─ 订购商品（商品名称 / 零售价 / {0} / 数量 / 金额）─", "─ 注文商品（商品名 / 小売価格 / {0} / 数量 / 金額）─"],
    ["─ 주문 상품 (상품명 / 사입가 / 수량 / 합계) ─", "─ Items (product / wholesale / qty / amount) ─", "─ 訂購商品（商品名稱 / 批發價 / 數量 / 金額）─", "─ 订购商品（商品名称 / 批发价 / 数量 / 金额）─", "─ 注文商品（商品名 / 卸価格 / 数量 / 金額）─"],
    ["■ {0}", "■ {0}", "■ {0}", "■ {0}", "■ {0}"],
    ["소비자가 합계 {0} → {1}", "Retail total {0} → {1}", "零售價合計 {0} → {1}", "零售价合计 {0} → {1}", "小売価格合計 {0} → {1}"],
    ["총 합계(사입가) : {0}", "Total (wholesale): {0}", "總計（批發價）：{0}", "总计（批发价）：{0}", "合計（卸価格）：{0}"],
    ["총 합계 : {0}", "Total: {0}", "總計：{0}", "总计：{0}", "合計：{0}"],
    ["{0} + 가격 문의 품목", "{0} + items priced on request", "{0} + 價格洽詢品項", "{0} + 价格咨询品项", "{0} + 価格お問い合わせ品目"],
    ["금액은 소비자가 기준이에요", "Amounts are based on retail prices", "金額以零售價計算", "金额以零售价计算", "金額は小売価格基準です"],
    ["사입가 = 소비자가의 {n}%", "Wholesale = {n}% of retail", "批發價 = 零售價的 {n}%", "批发价 = 零售价的 {n}%", "卸価格 = 小売価格の{n}%"],
    ["사입가 = 품목별 비율 적용", "Wholesale rate varies by item", "批發價依品項比例計算", "批发价按品项比例计算", "卸価格は品目ごとの掛け率を適用"],
    ["사입가 ({n}% 할인)", "Wholesale ({n}% off)", "批發價（折扣 {n}%）", "批发价（折扣 {n}%）", "卸価格（{n}%引き）"],
    ["소비자가 {0}에서 {n}% 할인", "{n}% off retail {0}", "零售價 {0}，折扣 {n}%", "零售价 {0}，折扣 {n}%", "小売価格{0}から{n}%引き"],
    ["소비자가 {0}에서 품목별 할인", "Item discounts off retail {0}", "零售價 {0}，依品項折扣", "零售价 {0}，按品项折扣", "小売価格{0}から品目別割引"],
    ["'문의' 품목은 별도 안내", "Prices marked 'Ask' will be confirmed separately", "「洽詢」品項另行通知", "“咨询”品项另行通知", "「お問い合わせ」品目は別途ご案内"],

    // ---- 로그인 ----
    ["삼묘상점 거래처 전용", "SAMMYO STORE Wholesale", "SAMMYO STORE 批發會員專用", "SAMMYO STORE 批发会员专用", "SAMMYO STORE 卸売会員専用"],
    ["가입 승인을 받은 메일 주소로 로그인해 주세요.", "Sign in with your approved email address.", "請使用已通過審核的電子郵件登入。", "请使用已通过审核的邮箱登录。", "承認済みのメールアドレスでログインしてください。"],
    ["메일 주소", "Email", "電子郵件", "电子邮箱", "メールアドレス"],
    ["비밀번호", "Password", "密碼", "密码", "パスワード"],
    ["비밀번호 보기", "Show password", "顯示密碼", "显示密码", "パスワードを表示"],
    ["비밀번호 숨기기", "Hide password", "隱藏密碼", "隐藏密码", "パスワードを隠す"],
    ["로그인", "Sign in", "登入", "登录", "ログイン"],
    ["자동 로그인", "Keep me signed in", "自動登入", "自动登录", "自動ログイン"],
    ["이 기기에서 30일 동안 유지", "30 days on this device", "在此裝置保留 30 天", "在此设备保留 30 天", "この端末で30日間"],
    ["로그아웃", "Sign out", "登出", "退出登录", "ログアウト"],
    ["처음이신가요?", "Business in Korea?", "韓國國內業者？", "韩国国内商家？", "韓国国内の事業者の方"],
    ["가입 신청 (내국인)", "Sign up (Korean form)", "申請加入（韓文表單）", "申请注册（韩文表单）", "会員登録（韓国語フォーム）"],
    ["New here?", "New here?", "第一次使用？", "第一次使用？", "初めての方"],
    ["Sign up (International)", "Sign up (International)", "申請加入（海外）", "申请注册（海外）", "会員登録（海外）"],
    ["비밀번호를 잊었다면 삼묘상점에 연락해 주세요.", "Forgot your password? Contact SAMMYO STORE", "忘記密碼請與 SAMMYO STORE 聯絡，", "忘记密码请联系 SAMMYO STORE，", "パスワードをお忘れの場合はSAMMYO STOREまでご連絡ください。"],
    ["임시 비밀번호를 알려 드려요.", "and we will give you a temporary one.", "我們會提供臨時密碼。", "我们会提供临时密码。", "仮パスワードをお知らせします。"],
    ["개인정보 처리방침", "Privacy policy (Korean)", "隱私權政策（韓文）", "隐私政策（韩文）", "プライバシーポリシー（韓国語）"],
    ["삼묘상점 관리자 로그인", "SAMMYO STORE admin sign-in", "SAMMYO STORE 管理員登入", "SAMMYO STORE 管理员登录", "SAMMYO STORE 管理者ログイン"],
    ["상품 데이터를 열지 못했어요. 삼묘상점에 알려 주세요.", "Could not open the product data. Please contact SAMMYO STORE.", "無法開啟商品資料，請與 SAMMYO STORE 聯絡。", "无法打开商品数据，请联系 SAMMYO STORE。", "商品データを開けませんでした。SAMMYO STOREまでご連絡ください。"],
    ["데이터를 불러오지 못했어요.", "Could not load the data.", "無法載入資料。", "无法载入数据。", "データを読み込めませんでした。"],
    ["이 브라우저에서는 열 수 없어요. 크롬이나 사파리로 열어 주세요.", "This browser is not supported. Please use Chrome or Safari.", "不支援此瀏覽器，請使用 Chrome 或 Safari。", "不支持此浏览器，请使用 Chrome 或 Safari。", "このブラウザでは開けません。ChromeまたはSafariをご利用ください。"],

    // ---- 내 정보 · 동의 ----
    ["내 정보", "My account", "我的資料", "我的资料", "会員情報"],
    ["입력할 정보가 있어요", "Information needed", "有資料待填寫", "有资料待填写", "入力が必要な情報があります"],
    ["로그인 메일", "Login email", "登入電子郵件", "登录邮箱", "ログインメール"],
    ["아이디", "Login ID", "帳號", "账号", "ログインID"],
    ["국가", "Country / Region", "國家/地區", "国家/地区", "国・地域"],
    ["세금계산서는 아래 정보로 발행돼요.", "Tax invoices are issued with the information below.", "稅金計算書將依下列資料開立。", "税务发票将按以下信息开具。", "税金計算書は下記の情報で発行されます。"],
    ["임시 비밀번호로 로그인했어요.", "You signed in with a temporary password.", "您已使用臨時密碼登入。", "您已使用临时密码登录。", "仮パスワードでログインしました。"],
    ["아래에서 새 비밀번호로 바꿔 주세요.", "Please set a new password below.", "請在下方設定新密碼。", "请在下方设置新密码。", "下で新しいパスワードに変更してください。"],
    ["발주하려면", "To place orders, please fill in:", "若要訂購，請填寫", "如需订购，请填写", "注文するには次の項目を入力してください："],
    ["을(를) 채워 주세요.", ".", "。", "。", "。"],
    ["{0}을(를) 넣어 주세요.", "Please fill in: {0}", "請填寫：{0}", "请填写：{0}", "入力してください：{0}"],
    ["비밀번호 바꾸기", "Change password", "變更密碼", "修改密码", "パスワード変更"],
    ["(바꿀 때만 적어 주세요)", "(only if you want to change it)", "（僅在變更時填寫）", "（仅在修改时填写）", "（変更する場合のみ）"],
    ["지금 비밀번호", "Current password", "目前密碼", "当前密码", "現在のパスワード"],
    ["지금 비밀번호 (받은 임시 비밀번호)", "Current password (the temporary one)", "目前密碼（收到的臨時密碼）", "当前密码（收到的临时密码）", "現在のパスワード（仮パスワード）"],
    ["새 비밀번호", "New password", "新密碼", "新密码", "新しいパスワード"],
    ["새 비밀번호 확인", "Confirm new password", "確認新密碼", "确认新密码", "新しいパスワード（確認）"],
    ["저장", "Save", "儲存", "保存", "保存"],
    ["지금 비밀번호를 넣어 주세요.", "Please enter your current password.", "請輸入目前密碼。", "请输入当前密码。", "現在のパスワードを入力してください。"],
    ["새 비밀번호는 6자 이상으로 정해 주세요.", "The new password must be at least 6 characters.", "新密碼至少需要 6 個字元。", "新密码至少需要 6 个字符。", "新しいパスワードは6文字以上にしてください。"],
    ["새 비밀번호 두 개가 서로 달라요.", "The new passwords do not match.", "兩次輸入的新密碼不一致。", "两次输入的新密码不一致。", "新しいパスワードが一致しません。"],
    ["비밀번호와 정보를 저장했어요", "Password and information saved", "已儲存密碼與資料", "已保存密码与资料", "パスワードと情報を保存しました"],
    ["내 정보를 저장했어요", "Your information was saved", "已儲存資料", "已保存资料", "会員情報を保存しました"],
    ["발주 담당자", "Order contact", "訂購聯絡人", "订购联系人", "発注ご担当者名"],
    ["정산 담당자", "Billing contact", "帳務聯絡人", "账务联系人", "経理ご担当者名"],
    ["정산 담당자 연락처", "Billing contact phone", "帳務聯絡電話", "账务联系电话", "経理ご担当者の電話番号"],
    ["정산 담당자 (세금계산서 · 입금)", "Billing contact (tax invoices · payments)", "帳務聯絡人（稅金計算書 · 付款）", "账务联系人（税务发票 · 付款）", "経理ご担当者（税金計算書・お支払い）"],
    ["발주 담당자와 동일", "Same as order contact", "與訂購聯絡人相同", "与订购联系人相同", "発注ご担当者と同じ"],
    ["상호", "Company name", "公司名稱", "公司名称", "会社名・店舗名"],
    ["사업자번호", "Business registration No.", "公司登記號碼", "统一社会信用代码", "事業者登録番号"],
    ["사업자등록번호", "Business registration No.", "公司登記號碼", "统一社会信用代码", "事業者登録番号"],
    ["대표자명", "Representative", "負責人", "负责人", "代表者名"],
    ["업태", "Business type", "營業型態", "经营类型", "業態"],
    ["종목", "Business item", "營業項目", "经营项目", "種目"],
    ["예: 소매", "e.g. Retail", "例：零售", "例：零售", "例：小売"],
    ["예: 문구, 잡화", "e.g. Stationery, gifts", "例：文具、雜貨", "例：文具、杂货", "例：文具、雑貨"],
    ["주소", "Address", "地址", "地址", "住所"],
    ["사업장 주소", "Business address", "營業地址", "经营地址", "事業所住所"],
    ["주소 검색", "Find address", "搜尋地址", "搜索地址", "住所検索"],
    ["상세 주소", "Address line 2", "詳細地址", "详细地址", "詳細住所"],
    ["층 · 호수", "Floor · Unit", "樓層 · 室號", "楼层 · 室号", "階・号室"],
    ["세금계산서 받을 메일", "Email for tax invoices", "稅金計算書收件信箱", "税务发票收件邮箱", "税金計算書の受信メール"],
    ["사업자등록증", "Business registration document", "公司登記證明文件", "营业执照", "事業者登録証"],
    ["파일 선택", "Choose file", "選擇檔案", "选择文件", "ファイルを選択"],
    ["등록되어 있어요 · 새로 올리면 바뀌어요", "Uploaded · choose a file to replace", "已上傳 · 重新上傳即可更換", "已上传 · 重新上传即可更换", "登録済み・再アップロードで変更できます"],
    ["사진(JPG · PNG) 또는 PDF", "Image (JPG · PNG) or PDF", "圖片(JPG · PNG) 或 PDF", "图片(JPG · PNG) 或 PDF", "画像(JPG・PNG)またはPDF"],
    ["개인정보 수집·이용 동의", "Consent to collection and use of personal information", "個人資料蒐集與使用同意", "个人信息收集与使用同意", "個人情報の収集・利用への同意"],
    ["삼묘상점 도매몰을 계속 이용하려면 아래 내용에 동의해 주세요. 한 번만 받아요.", "To keep using SAMMYO STORE Wholesale, please agree to the terms below. We only ask once.", "若要繼續使用 SAMMYO STORE 批發商城，請同意以下內容。僅需同意一次。", "如需继续使用 SAMMYO STORE 批发商城，请同意以下内容。仅需同意一次。", "SAMMYO STORE 卸売モールを引き続きご利用いただくには、以下の内容に同意してください。一度だけお願いしています。"],
    ["(필수) 위 개인정보 수집·이용에 동의해요", "(Required) I agree to the collection and use of my personal information", "(必填) 我同意上述個人資料蒐集與使用", "(必填) 我同意上述个人信息的收集与使用", "(必須) 上記の個人情報の収集・利用に同意します"],
    ["동의하지 않음 (로그아웃)", "Decline (sign out)", "不同意（登出）", "不同意（退出登录）", "同意しない（ログアウト）"],
    ["동의하고 계속", "Agree and continue", "同意並繼續", "同意并继续", "同意して続ける"],
    ["동의 칸에 체크해 주세요.", "Please tick the consent box.", "請勾選同意欄。", "请勾选同意栏。", "同意欄にチェックを入れてください。"],

    // ---- 서버 안내 ----
    ["서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요", "Could not connect to the server. Please check your internet connection", "無法連線至伺服器，請檢查網路連線", "无法连接服务器，请检查网络连接", "サーバーに接続できません。インターネット接続を確認してください"],
    ["서버 응답을 읽지 못했어요", "Could not read the server response", "無法讀取伺服器回應", "无法读取服务器响应", "サーバーの応答を読み取れませんでした"],
    ["서버 응답 오류 ({n})", "Server error ({n})", "伺服器錯誤 ({n})", "服务器错误 ({n})", "サーバーエラー ({n})"],
    ["요청을 처리하지 못했어요", "The request could not be processed", "無法處理您的要求", "无法处理您的请求", "リクエストを処理できませんでした"],
    ["로그인이 필요해요", "Please sign in", "請先登入", "请先登录", "ログインしてください"],
    ["메일 주소나 비밀번호가 맞지 않아요", "Incorrect email or password", "電子郵件或密碼不正確", "邮箱或密码不正确", "メールアドレスまたはパスワードが正しくありません"],
    ["비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요", "Too many failed attempts. Please try again in 10 minutes", "密碼錯誤次數過多，請 10 分鐘後再試", "密码错误次数过多，请 10 分钟后再试", "パスワードを何度も間違えました。10分後にもう一度お試しください"],
    ["아직 가입 승인 전이에요. 삼묘상점에서 승인하면 로그인할 수 있어요", "Your application is awaiting approval. You can sign in once it is approved", "您的申請尚在審核中，通過後即可登入", "您的申请尚在审核中，通过后即可登录", "お申し込みは承認待ちです。承認後にログインできます"],
    ["이용이 멈춘 계정이에요. 삼묘상점에 문의해 주세요", "This account is suspended. Please contact SAMMYO STORE", "此帳號已停用，請與 SAMMYO STORE 聯絡", "此账号已停用，请联系 SAMMYO STORE", "このアカウントは停止中です。SAMMYO STOREまでお問い合わせください"],
    ["지금 비밀번호가 맞지 않아요", "The current password is incorrect", "目前密碼不正確", "当前密码不正确", "現在のパスワードが正しくありません"],
    ["지금과 다른 비밀번호로 정해 주세요", "Please choose a different password", "請設定與目前不同的密碼", "请设置与当前不同的密码", "現在と異なるパスワードにしてください"],
    ["비밀번호는 6자 이상으로 정해 주세요", "Password must be at least 6 characters", "密碼至少需要 6 個字元", "密码至少需要 6 个字符", "パスワードは6文字以上にしてください"],
    ["임시 비밀번호를 먼저 바꿔 주세요 (오른쪽 위 내 정보)", "Please change your temporary password first (My account, top right)", "請先變更臨時密碼（右上角「我的資料」）", "请先修改临时密码（右上角“我的资料”）", "先に仮パスワードを変更してください（右上の会員情報）"],
    ["내 정보에서 {0}을(를) 먼저 넣어 주세요", "Please fill in {0} in My account first", "請先在「我的資料」填寫 {0}", "请先在“我的资料”填写 {0}", "先に会員情報で{0}を入力してください"],
    ["주문할 수 없는 상품이 있어요. 새로고침한 뒤 다시 골라 주세요 · 部分商品無法訂購，請重新整理頁面", "Some products are not available to order. Please refresh the page and choose again", "部分商品無法訂購，請重新整理頁面後再選擇", "部分商品无法订购，请刷新页面后重新选择", "注文できない商品があります。ページを更新してもう一度選んでください"],
    ["주문 내용이 비어 있어요", "The order is empty", "訂單內容為空", "订单内容为空", "注文内容が空です"],
    ["품목이 너무 많아요. 나눠서 발주해 주세요", "Too many items. Please split the order", "品項過多，請分次訂購", "品项过多，请分次订购", "品目が多すぎます。分けて注文してください"],
    ["주문 내용이 너무 길어요. 나눠서 발주해 주세요", "The order is too large. Please split it", "訂單內容過長，請分次訂購", "订单内容过长，请分次订购", "注文内容が長すぎます。分けて注文してください"],
    ["임시 저장 내용이 너무 길어요", "The draft is too large", "暫存內容過長", "暂存内容过长", "一時保存の内容が長すぎます"],
    ["발주를 찾지 못했어요", "Order not found", "找不到訂單", "找不到订单", "注文が見つかりません"],
    ["이미 발송된 발주는 고칠 수 없어요. 삼묘상점에 문의해 주세요", "Shipped orders cannot be changed. Please contact SAMMYO STORE", "已出貨的訂單無法修改，請與 SAMMYO STORE 聯絡", "已发货的订单无法修改，请联系 SAMMYO STORE", "発送済みの注文は変更できません。SAMMYO STOREまでお問い合わせください"],
    ["상호는 비워 둘 수 없어요", "Company name is required", "公司名稱不可空白", "公司名称不能为空", "会社名は必須です"],
    ["메일 주소를 확인해 주세요: {0}", "Please check the email address: {0}", "請確認電子郵件：{0}", "请确认邮箱：{0}", "メールアドレスを確認してください：{0}"],
    ["統一編號請填寫 8 位數字 (사업자번호는 숫자 8자리로 넣어 주세요)", "Please enter an 8-digit business registration number", "統一編號請填寫 8 位數字", "统一编号请填写 8 位数字", "統一編號は8桁の数字で入力してください"],
    ["사업자번호는 숫자 10자리로 넣어 주세요", "Please enter a 10-digit business registration number", "公司登記號碼請填寫 10 位數字", "统一社会信用代码请填写 10 位数字", "事業者登録番号は10桁の数字で入力してください"],
    ["사업자등록증은 사진(JPG · PNG) 또는 PDF로 올려 주세요", "Please upload an image (JPG · PNG) or a PDF", "請上傳圖片(JPG · PNG)或 PDF", "请上传图片(JPG · PNG)或 PDF", "画像(JPG・PNG)またはPDFをアップロードしてください"],
    ["사업자등록증 파일이 너무 커요 (8MB까지)", "The file is too large (8 MB max)", "檔案太大（上限 8MB）", "文件太大（上限 8MB）", "ファイルが大きすぎます（8MBまで）"],
  ];

  const LANGS = [["ko", "한국어"], ["en", "English"], ["zh", "中文"], ["ja", "日本語"]];
  const COL = { en: 1, "zh-Hant": 2, "zh-Hans": 3, ja: 4 };
  const STORE = "samyo-lang";   // { 계정 번호: 언어 } — 사용자가 직접 고른 언어
  const COUNTRIES = (window.ORDER_CONFIG || {}).countries || [];
  const HOME = (COUNTRIES[0] || {}).name || "대한민국";

  // ---- 어떤 언어로 보여 줄지 ----
  let who = "login", country = "", lang = "ko";
  const picks = () => { try { return JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch { return {}; } };
  /** 가입한 나라의 기본 언어 (국내 = 한국어, 대만 · 홍콩 · 중국 = 중국어, 일본 = 일본어, 그 밖 = 영어) */
  function countryLang(c) {
    if (!c || c === HOME) return "ko";
    return (COUNTRIES.find((x) => x.name === c) || {}).lang || "en";
  }
  // '중문'은 나라에 맞춰 번체 · 간체로. 나라를 모르면 브라우저 언어를 보고, 그래도 모르면 번체(대만)
  function full(code) {
    if (code !== "zh") return code;
    const c = countryLang(country);
    if (c.startsWith("zh")) return c;
    return /^zh(-(cn|sg|hans))/i.test(navigator.language || "") ? "zh-Hans" : "zh-Hant";
  }
  // 이 기기에 메일 주소를 남기지 않게 계정은 짧은 번호로 바꿔 기억해요
  const tag = (id) => { let h = 5381; for (const ch of String(id)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0; return "u" + h.toString(36); };
  const short = (l) => (l.startsWith("zh") ? "zh" : l);
  /** 보는 사람이 바뀔 때 (로그인 화면 · 로그인한 거래처 · 관리자 미리보기). 직접 고른 언어가 있으면 그 언어 */
  function use(id, c) {
    who = !id || id === "login" || /^preview:/.test(id) ? id || "login" : tag(id); country = c || "";
    const p = picks()[who];
    apply(LANGS.some(([k]) => k === p) ? full(p) : countryLang(country));
  }
  function choose(code) {
    try { const p = picks(); p[who] = code; localStorage.setItem(STORE, JSON.stringify(p)); } catch {}
    apply(full(code));
  }

  // ---- 문구 바꾸기 ----
  const EXACT = new Map(ROWS.map((r) => [r[0], r]));
  const PATTERNS = ROWS.filter((r) => /\{[n\d]\}/.test(r[0])).map((r) => ({
    re: new RegExp("^" + r[0].replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{n\}/g, "([\\d,]+)").replace(/\{\d\}/g, "(.+?)") + "$"),
    keys: r[0].match(/\{[n\d]\}/g), r, len: r[0].replace(/\{[n\d]\}/g, "").length,
  })).sort((a, b) => b.len - a.len);   // 고정된 글자가 긴 문구부터 맞춰 봐요
  const HANGUL = /[가-힣]/;
  const DOW = { "일": ["Sun", "日", "日", "日"], "월": ["Mon", "一", "一", "月"], "화": ["Tue", "二", "二", "火"], "수": ["Wed", "三", "三", "水"], "목": ["Thu", "四", "四", "木"], "금": ["Fri", "五", "五", "金"], "토": ["Sat", "六", "六", "土"] };
  const MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  const p2 = (n) => String(n).padStart(2, "0");
  const clock = (ap, h, m) => `${p2((Number(h) % 12) + (ap === "오후" ? 12 : 0))}:${m}`;
  const RULES = [
    [/^([\d,]+)원( \+)?$/, (m) => `₩${m[1]}${m[2] || ""}`],
    [/^(\d{4})\. (\d\d)\. (\d\d)\. (오전|오후) (\d+):(\d\d)$/, (m) => `${m[1]}-${m[2]}-${m[3]} ${clock(m[4], m[5], m[6])}`],
    [/^(\d+)\. (\d+)\. (오전|오후) (\d+):(\d\d)$/, (m) => `${m[1]}/${m[2]} ${clock(m[3], m[4], m[5])}`],
    [/^(오전|오후) (\d+):(\d\d)$/, (m) => clock(m[1], m[2], m[3])],
    [/^(\d+)년 (\d+)월 (\d+)일 \((.)\)$/, (m, c) => { const d = (DOW[m[4]] || [])[c - 1] || ""; return c === 1 ? `${d}, ${MON[m[2] - 1]} ${m[3]}, ${m[1]}` : `${m[1]}年${m[2]}月${m[3]}日 (${d})`; }],
    // 상품 종류 "키링 (모션)": 두 말을 다 알 때만
    [/^([^()]+) \(([^()]+)\)$/, (m, c) => { const a = EXACT.get(m[1]), b = EXACT.get(m[2]); return a && b ? `${a[c]} (${b[c]})` : null; }],
  ];
  let cache = new Map(), back = new Map();   // back: 바꾼 문구 → 원래 한국어
  function look(s, c) {
    const e = EXACT.get(s);
    if (e) return e[c];
    if (!HANGUL.test(s)) return s;
    for (const [re, fn] of RULES) { const m = re.exec(s), v = m && fn(m, c); if (v) return v; }
    const cut = (sep) => {
      const parts = s.split(sep);
      if (parts.length < 2) return "";
      const out = parts.map((x, i) => (i % 2 || !x ? x : line(x, c))).join("");
      return out !== s ? out : "";
    };
    const dots = cut(/(\s*·\s+)/);
    if (dots) return dots;
    for (const { re, keys, r } of PATTERNS) {
      const m = re.exec(s);
      if (!m) continue;
      const got = {}, ns = [];
      keys.forEach((k, i) => { if (k === "{n}") ns.push(m[i + 1]); else got[k] = line(m[i + 1], c); });
      let i = 0;
      // {n} 이 여러 개면 순서대로. 영어 "{n}% off retail {0}" 처럼 자리가 바뀌는 건 하나뿐이라 괜찮아요
      return r[c].replace(/\{n\}|\{\d\}/g, (k) => (k === "{n}" ? ns[i++] : got[k]));
    }
    return cut(/( \/ )/) || cut(/(, )/) || s;   // "상품명 / 4,500원 / 3개", "상호, 연락처" 처럼 이어 쓴 말
  }
  function line(s, c) {
    const t = s.trim();
    if (!t) return s;
    const v = look(t, c);
    return v === t ? s : s.replace(t, () => v);
  }
  /** 한국어 문구 → 지금 언어 (모르는 말은 그대로) */
  function tr(s) {
    s = String(s == null ? "" : s);
    const c = COL[lang];
    if (!c || !s) return s;
    if (cache.has(s)) return cache.get(s);
    const t = s.trim();
    const out = t.includes("\n") ? s.split("\n").map((x) => line(x, c)).join("\n") : line(s, c);
    if (cache.size > 5000) cache.clear();
    cache.set(s, out);
    if (out !== s) back.set(out.trim(), t);
    return out;
  }

  // ---- 화면에 입히기: 글자와 placeholder · title 등을 바꾸고, 원래 말은 따로 기억해 둬요 ----
  const ATTRS = ["placeholder", "aria-label", "title", "alt"];
  const SKIP = "script,style,textarea,.name,.acct-name,.doc-nm span,.chg-nm,#zoomName,.grade-pick,[data-raw]";   // 상품명 · 업체명은 그대로
  const seen = new WeakMap(), seenAttr = new WeakMap();
  function origin(cur, rec) {
    if (rec && rec.out === cur) return rec.ko;
    const ko = back.get(cur.trim());
    return ko ? cur.replace(cur.trim(), () => ko) : cur;
  }
  function doText(n) {
    const cur = n.nodeValue;
    if (!cur || !cur.trim()) return;
    if (n.parentElement && n.parentElement.closest(SKIP)) return;
    const ko = origin(cur, seen.get(n)), out = tr(ko);
    if (out !== ko || ko !== cur) seen.set(n, { ko, out });
    if (out !== cur) n.nodeValue = out;
  }
  function doAttrs(el) {
    for (const a of ATTRS) {
      const cur = el.getAttribute(a);
      if (!cur) continue;
      const m = seenAttr.get(el) || {}, ko = origin(cur, m[a]), out = tr(ko);
      if (out !== ko || ko !== cur) { m[a] = { ko, out }; seenAttr.set(el, m); }
      if (out !== cur) el.setAttribute(a, out);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doAttrs(root);
    for (const el of root.querySelectorAll("[placeholder],[aria-label],[title],[alt]")) doAttrs(el);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const all = [];
    while (w.nextNode()) all.push(w.currentNode);
    all.forEach(doText);
  }
  let titleKo = document.title;
  /** 창 제목 (한국어로 넣으면 지금 언어로) */
  function title(ko) { titleKo = ko; document.title = tr(ko); }

  function apply(l) {
    if (l === lang && document.documentElement.lang === l) { syncPickers(); return; }
    lang = l; cache.clear();
    document.documentElement.lang = l;
    if (document.body) walk(document.body);
    title(titleKo);
    syncPickers();
  }
  new MutationObserver((list) => {
    if (lang === "ko") return;
    for (const m of list) {
      if (m.type === "characterData") doText(m.target);
      else if (m.type === "attributes") doAttrs(m.target);
      else for (const n of m.addedNodes) if (n.isConnected) walk(n);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  for (const k of ["confirm", "alert"]) { const old = window[k].bind(window); window[k] = (m) => old(tr(m)); }

  // ---- 언어 고르기 ----
  const css = document.createElement("style");
  css.textContent = `
  html[lang="ja"] body,html[lang="ja"] :is(button,input,select,textarea){font-family:"Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif}
  html[lang="zh-Hant"] body,html[lang="zh-Hant"] :is(button,input,select,textarea){font-family:"PingFang TC","Microsoft JhengHei",sans-serif}
  html[lang="zh-Hans"] body,html[lang="zh-Hans"] :is(button,input,select,textarea){font-family:"PingFang SC","Microsoft YaHei",sans-serif}
  html:is([lang="ja"],[lang^="zh"]) body :not(dd){word-break:normal}
  html:is([lang="ja"],[lang^="zh"]) body th{word-break:keep-all}
  .lang-pick{height:40px;padding:0 10px;border:0;border-radius:12px;background:var(--fill,#f2f1ef);color:inherit;font:inherit;font-size:14px;font-weight:600;cursor:pointer;flex:none}
  @media (max-width:700px){.lang-pick{height:36px;font-size:13px;border-radius:10px}}
  .lang-row{display:flex;align-items:center;flex-wrap:wrap;justify-content:center;gap:4px;margin:0 0 16px}
  #site-gate .lang-row button{height:auto;min-height:0;border:0;border-radius:999px;background:none;color:#8a919b;font:inherit;font-size:13px;font-weight:600;line-height:1.3;padding:7px 11px;cursor:pointer}
  #site-gate .lang-row button[aria-pressed="true"]{background:#e9f0f7;color:#1e4d76}`;
  document.head.appendChild(css);
  function syncPickers() {
    const s = short(lang);
    document.querySelectorAll(".lang-pick").forEach((el) => { el.value = s; });
    document.querySelectorAll(".lang-row button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === s)));
  }
  /** 위쪽 메뉴에 언어 고르기 칸 넣기 */
  function mount(nav) {
    if (!nav || nav.querySelector(".lang-pick")) return;
    const el = document.createElement("select");
    el.className = "lang-pick"; el.setAttribute("aria-label", "Language");
    el.innerHTML = LANGS.map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
    el.addEventListener("change", () => choose(el.value));
    nav.prepend(el);
    syncPickers();
  }
  /** 로그인 화면의 언어 버튼 */
  const rowHtml = () => `<div class="lang-row" role="group" aria-label="Language">${LANGS.map(([k, n]) => `<button type="button" data-lang="${k}" aria-pressed="${k === short(lang)}">${n}</button>`).join("")}</div>`;
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".lang-row button"); if (b) choose(b.dataset.lang); });

  window.I18N = { use, choose, tr, title, mount, rowHtml, countryLang, get lang() { return lang; } };
  // 이미 로그인한 창이면 처음부터 그 계정의 언어로
  let acc = null;
  try { acc = (JSON.parse(sessionStorage.getItem("samyo-session") || localStorage.getItem("samyo-auto") || "null") || {}).account; } catch {}
  if (acc) use(acc.id, acc.country); else use("login", "");
})();
