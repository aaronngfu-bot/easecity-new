"""Quotation T&C — single source for the review pack and the live text.

Three versions per clause:
  base  — text live before the 2026-12-09 legal pass (commit 7763d78)
  word  — wording edits only: same deal as `base`. This is what goes live.
  prop  — `word` plus the proposed deal changes, PENDING APPROVAL.

Commercial figures are wrapped in ⟦…⟧ so the review documents can mark them
"pending confirmation"; the live text strips the brackets.

Each deal change in `changes` carries flags:
  PAY  — affects what either party must pay
  LIAB — affects what either party is liable for
  TERM — affects when either party can terminate (or how notice is given)
"""

DEFS = {
    'en': 'In these terms, "we", "us" and "our" mean EaseCity Technologies Limited, and "the Client" means the person or company to whom this quotation is addressed.',
    'zh': '本條款中，「本公司」指 EaseCity Technologies Limited；「客戶」指本報價單之收件人士或公司。',
}

CLAUSES = [
    {
        'no': 1, 'en_title': 'Validity', 'zh_title': '有效期',
        'word_en': 'This quotation is valid until the "Valid Until" date stated or, if none is stated, for ⟦one month⟧ from its date of issue. After that, prices, scope and availability must be reconfirmed by us in writing. We may correct any clerical, typographical or arithmetical error in this quotation.',
        'word_zh': '本報價單有效至所列「有效期至」日期；如未列明，則自發出日期起⟦一個月⟧內有效。逾期後，價格、工作範圍及檔期須經本公司書面重新確認。本公司可更正本報價單內任何文書、排印或計算錯誤。',
    },
    {
        'no': 2, 'en_title': 'Acceptance and Entire Agreement', 'zh_title': '接納及完整協議',
        'word_en': "The Client accepts this quotation by signing it (by hand or electronically), confirming it online, paying any amount under it, or issuing a purchase order that states our quotation number and matches this quotation's scope, price and payment terms; a matching purchase order is an acceptance without the quotation being signed. A purchase order that differs from this quotation in any of those respects is not an acceptance, and we will not start work until the difference has been agreed in writing. The parties agree that electronic signatures and records are binding, as recognised by the Electronic Transactions Ordinance (Cap. 553). On acceptance, this quotation and these terms constitute the entire agreement between the parties and supersede all prior discussions; any other terms printed on or attached to the Client's purchase order or similar document do not apply unless we agree to them in writing. Any variation must be agreed in writing by both parties.",
        'word_zh': '客戶以親筆或電子方式簽署、經網上確認、支付本報價單下任何款項，或發出註明本報價單編號、且工作範圍、金額及付款條件均與本報價單相符之採購單，即視為接納本報價單；相符之採購單即構成接納，毋須另行簽回報價單。採購單如在上述任何方面與本報價單不符，即不構成接納；在雙方以書面確認有關差異前，本公司不會開展工作。雙方同意，電子簽署及電子紀錄具約束力，並獲《電子交易條例》（第 553 章）承認。一經接納，本報價單連同本條款即構成雙方之完整協議，並取代雙方此前一切討論；客戶採購單或類似文件上印列或附帶之任何其他條款，除經本公司書面同意外，概不適用。任何修改須經雙方以書面同意。',
        'prop_en': "The Client accepts this quotation by signing it (by hand or electronically), confirming it online, paying any amount under it, or issuing a purchase order that states our quotation number and matches this quotation's scope, price and payment terms; a matching purchase order is an acceptance without the quotation being signed. A purchase order that differs from this quotation in any of those respects is not an acceptance, and we will not start work until the difference has been agreed in writing. The parties agree that electronic signatures and records are binding, as recognised by the Electronic Transactions Ordinance (Cap. 553). On acceptance, this quotation and these terms constitute the entire agreement between the parties and supersede all prior negotiations, representations and understandings; any other terms printed on or attached to the Client's purchase order or similar document do not apply unless we agree to them in writing. Any variation must be agreed in writing (email suffices) by both parties.",
        'prop_zh': '客戶以親筆或電子方式簽署、經網上確認、支付本報價單下任何款項，或發出註明本報價單編號、且工作範圍、金額及付款條件均與本報價單相符之採購單，即視為接納本報價單；相符之採購單即構成接納，毋須另行簽回報價單。採購單如在上述任何方面與本報價單不符，即不構成接納；在雙方以書面確認有關差異前，本公司不會開展工作。雙方同意，電子簽署及電子紀錄具約束力，並獲《電子交易條例》（第 553 章）承認。一經接納，本報價單連同本條款即構成雙方之完整協議，並取代雙方此前一切磋商、陳述及諒解；客戶採購單或類似文件上印列或附帶之任何其他條款，除經本公司書面同意外，概不適用。任何修改須經雙方以書面（包括電郵）同意。',
    },
    {
        'no': 3, 'en_title': 'Scope and Changes', 'zh_title': '工作範圍及變更',
        'word_en': 'Only the services and deliverables expressly listed in this quotation are included. Any additional work, including work arising from changed requirements, new features or extra content, will be treated as a change request and quoted separately; we are not obliged to start it until it is agreed in writing. Timelines are estimates and run from the latest of: acceptance of this quotation; our receipt of any deposit payable on acceptance; and our receipt of all materials required from the Client to start work.',
        'word_zh': '本報價單僅包括明確列出之服務及交付項目。任何額外工作，包括因需求變更、新增功能或額外內容而產生之工作，均視作變更要求並另行報價；在書面同意前，本公司並無責任開展該等工作。時間表僅屬估算，自下列最後發生之日起計：本報價單獲接納之日；本公司收到須於接納時繳付之訂金（如有）之日；及本公司收齊客戶開展工作所需全部資料之日。',
    },
    {
        'no': 4, 'en_title': 'Fees and Payment', 'zh_title': '費用及付款',
        'word_en': 'The Payment Terms in this quotation state any deposit, when we invoice and when each invoice is due, and prevail over this clause. If they state none, ⟦50%⟧ of the total is payable on acceptance as a non-refundable deposit, and the balance is invoiced on completion and delivery and is due within ⟦14 days⟧ of the invoice date. Where we invoice on completion and delivery, we may issue the invoice once the agreed work has been completed and delivered to the Client, without waiting for acceptance. Prices exclude bank charges, which are borne by the Client, and any taxes, duties or withholding imposed outside Hong Kong. All payments must be made in full, without set-off or deduction.',
        'word_zh': '本報價單「付款條款」列明訂金（如有）、本公司開出發票之時間及各發票之付款期限，並優先於本條適用。如付款條款未有列明，總額之⟦50%⟧須於接納時繳付，作為不可退還之訂金；餘額於完成並交付時開出發票，並須於發票日期起⟦14 天⟧內付清。如於完成並交付時開出發票，本公司可於協定工作完成並交付客戶後即開出發票，毋須等待驗收。價格不包括銀行手續費（由客戶承擔）及香港以外徵收之任何稅項、關稅或預扣稅。所有款項須全數支付，不得抵銷或扣減。',
        'prop_en': 'The Payment Terms in this quotation state any deposit, when we invoice and when each invoice is due, and prevail over this clause. If they state none, ⟦50%⟧ of the total is payable on acceptance as a non-refundable deposit, and the balance is invoiced on completion and delivery and is due within ⟦14 days⟧ of the invoice date. Where we invoice on completion and delivery, we may issue the invoice once the agreed work has been completed and delivered to the Client, without waiting for acceptance. All bank charges are borne by the Client. Prices exclude any taxes or duties imposed outside Hong Kong; if any tax must be withheld from a payment, the Client will pay such additional amount as ensures that we receive the full amount invoiced. All payments must be made in full, without set-off or deduction.',
        'prop_zh': '本報價單「付款條款」列明訂金（如有）、本公司開出發票之時間及各發票之付款期限，並優先於本條適用。如付款條款未有列明，總額之⟦50%⟧須於接納時繳付，作為不可退還之訂金；餘額於完成並交付時開出發票，並須於發票日期起⟦14 天⟧內付清。如於完成並交付時開出發票，本公司可於協定工作完成並交付客戶後即開出發票，毋須等待驗收。一切銀行手續費由客戶承擔。價格不包括香港以外徵收之任何稅項或關稅；如任何款項須依法預扣稅款，客戶須額外支付相應款項，確保本公司收足發票全數。所有款項須全數支付，不得抵銷或扣減。',
    },
    {
        'no': 5, 'en_title': 'Late Payment', 'zh_title': '逾期付款',
        'word_en': 'Overdue amounts bear interest at ⟦1.5% per month⟧, accruing daily from the due date until the date of payment. While any amount is overdue, we may, on ⟦7 days\'⟧ written notice and without liability, suspend work, delivery, hosting, licences or access to any service, and any affected timeline will be extended accordingly. The Client will reimburse our reasonable costs of recovering overdue amounts, including legal and collection fees.',
        'word_zh': '逾期款項自到期日起按⟦每月 1.5%⟧計息，按日累計，直至付款日為止。如有任何款項逾期，本公司可於發出⟦7 天⟧書面通知後暫停工作、交付、寄存、授權或任何服務之使用權，而毋須承擔任何責任，受影響之時間表亦相應順延。客戶須償付本公司追討逾期款項之合理費用，包括法律費用及收款費用。',
        'prop_en': 'Overdue amounts bear interest at ⟦1.5% per month⟧, accruing daily from the due date until the date of actual payment, both before and after judgment. While any amount is overdue, we may, on ⟦7 days\'⟧ written notice and without liability, suspend work, delivery, hosting, licences or access to any service, and any affected timeline will be extended accordingly. The Client will reimburse on demand our costs of recovering overdue amounts, including legal fees on a full indemnity basis and collection agency fees.',
        'prop_zh': '逾期款項自到期日起按⟦每月 1.5%⟧計息，按日累計，直至實際付款日為止，判決前後均適用。如有任何款項逾期，本公司可於發出⟦7 天⟧書面通知後暫停工作、交付、寄存、授權或任何服務之使用權，而毋須承擔任何責任，受影響之時間表亦相應順延。客戶須應要求償付本公司追討逾期款項之費用，包括按全數彌償基準計算之法律費用及收款代理費用。',
    },
    {
        'no': 6, 'en_title': 'Client Responsibilities', 'zh_title': '客戶責任',
        'word_en': 'The Client will provide timely instructions, feedback, approvals, access and materials, and will ensure that they are accurate and lawful. Delays caused by the Client or by third parties acting for it will extend the timeline and may incur additional fees. If the Client suspends the project for more than ⟦30 days⟧, we may invoice all work performed to date and charge a remobilisation fee.',
        'word_zh': '客戶須適時提供指示、意見、批核、登入權限及素材，並確保其準確及合法。因客戶或代其行事之第三方導致之延誤，時間表將相應順延，並可能產生額外費用。如客戶暫停項目超過⟦30 天⟧，本公司可就截至當日已完成之工作開出發票，並收取重新啟動費用。',
        'prop_en': 'The Client will provide timely instructions, feedback, approvals, access and materials, and will ensure that they are accurate and lawful. Delays caused by the Client or by third parties acting for it will extend the timeline and may incur additional fees. If the Client suspends the project for more than ⟦30 days⟧, we may invoice all work performed to date and charge a reasonable remobilisation fee.',
        'prop_zh': '客戶須適時提供指示、意見、批核、登入權限及素材，並確保其準確及合法。因客戶或代其行事之第三方導致之延誤，時間表將相應順延，並可能產生額外費用。如客戶暫停項目超過⟦30 天⟧，本公司可就截至當日已完成之工作開出發票，並收取合理之重新啟動費用。',
    },
    {
        'no': 7, 'en_title': 'Revisions and Acceptance', 'zh_title': '修改及驗收',
        'prop_en_title': 'Revisions, Delivery and Acceptance', 'prop_zh_title': '修改、交付及驗收',
        'word_en': 'Unless otherwise stated, the price includes up to ⟦two rounds⟧ of revisions per deliverable; further revisions are charged at our then-current rates. A deliverable is deemed accepted on the earlier of (a) its use by the Client in a live environment and (b) the expiry of ⟦7 days⟧ after delivery, unless within that period the Client notifies us in writing of a material non-conformity with the agreed scope.',
        'word_zh': '除另有說明外，報價已包括每項交付物最多⟦兩輪⟧修改；額外修改按本公司當時收費另計。交付物於下列較早之日期視為已獲驗收：(a) 客戶將其正式上線使用之日；及 (b) 交付後滿⟦7 天⟧之日；除非客戶已於該期間內以書面通知本公司，交付物與協定範圍有重大不符。',
        'prop_en': '(a) Unless otherwise stated, the price includes up to ⟦two rounds⟧ of revisions per deliverable; further revisions are charged at our then-current rates.\n(b) A deliverable is delivered when we notify the Client in writing (email suffices) that it is ready for review and give the Client access to it.\n(c) The Client has ⟦7 days⟧ from delivery to review the deliverable. If it fails materially to conform to the agreed scope, the Client must, within that period, notify us in writing, describing each non-conformity in reasonable detail. We will correct the non-conformities and redeliver, and a new review period of ⟦7 days⟧ then applies to the corrected items only.\n(d) A deliverable is accepted on the earliest of: (i) the Client\'s written confirmation of acceptance; (ii) its use by the Client in a live or production environment; and (iii) the end of the review period without a notice under paragraph (c). Minor issues that do not prevent use do not delay acceptance and will be corrected under clause 11.\n(e) Acceptance, including deemed acceptance, does not affect the warranty in clause 11, which starts on the date of acceptance.',
        'prop_zh': '(a) 除另有說明外，報價已包括每項交付物最多⟦兩輪⟧修改；額外修改按本公司當時收費另計。\n(b) 本公司以書面（包括電郵）通知客戶交付物已可供審閱並向客戶提供存取權時，即屬交付。\n(c) 客戶可於交付後⟦7 天⟧內審閱交付物。如交付物與協定範圍有重大不符，客戶須於該期間內以書面通知本公司，並合理詳細說明每項不符之處。本公司將修正該等不符之處並重新交付，其後經修正之項目另設⟦7 天⟧審閱期。\n(d) 交付物於下列最早之日期視為已獲驗收：(i) 客戶書面確認驗收之日；(ii) 客戶將其正式上線或投入生產環境使用之日；及 (iii) 審閱期屆滿而客戶未有根據 (c) 段發出通知之日。不影響使用之輕微問題不會延遲驗收，並將根據第 11 條修正。\n(e) 驗收（包括視為驗收）不影響第 11 條之保證，該保證自驗收之日起計。',
    },
    {
        'no': 8, 'en_title': 'Intellectual Property', 'zh_title': '知識產權',
        'word_en': '(a) We retain all intellectual property rights in our pre-existing materials, know-how, tools, code libraries, frameworks, templates and software products (including EC-Share), and in any generic components developed during the project ("Our Materials").\n(b) Subject to full payment of all amounts due, we assign to the Client the copyright in the final bespoke deliverables created specifically for the Client and listed in this quotation, and grant the Client a non-exclusive, perpetual, non-transferable licence to use Our Materials incorporated in them, solely as part of those deliverables.\n(c) Until full payment, all rights in the deliverables remain with us, and the Client may use them for review purposes only.\n(d) Third-party and open-source components remain subject to their own licences. Drafts, source files, working files and unused concepts are not included unless expressly listed.\n(e) This clause 8 is the parties\' agreement on copyright for the purposes of section 15 of the Copyright Ordinance (Cap. 528) and excludes any other right or exclusive licence the Client might otherwise have under that section.',
        'word_zh': '(a) 本公司既有之素材、技術知識、工具、程式庫、框架、範本及軟件產品（包括 EC-Share），以及項目期間開發之任何通用元件（「本公司素材」），其一切知識產權均歸本公司所有。\n(b) 在客戶付清所有應付款項之前提下，本公司將專為客戶製作並列於本報價單之最終訂製交付物之版權轉讓予客戶，並授予客戶非獨家、永久、不可轉讓之許可，僅可作為該等交付物之一部分使用其中所含之本公司素材。\n(c) 全數付款前，交付物之一切權利仍歸本公司所有，客戶只可作審閱用途。\n(d) 第三方及開源元件受其各自之授權條款約束。除已明確列出外，草稿、原始檔、工作檔及未採用之方案均不包括在內。\n(e) 本第 8 條為雙方就《版權條例》（第 528 章）第 15 條之版權安排所作之協議，並排除客戶根據該條可能享有之任何其他權利或獨家特許。',
        'prop_en': '(a) We retain all intellectual property rights in our pre-existing materials, know-how, tools, code libraries, frameworks, templates and software products (including EC-Share), and in any generic components developed during the project ("Our Materials").\n(b) Subject to full payment of all amounts due, we assign to the Client the copyright in the final bespoke deliverables created specifically for the Client and listed in this quotation, and grant the Client a non-exclusive, perpetual, non-transferable licence to use Our Materials incorporated in them, solely as part of those deliverables.\n(c) Until full payment, all rights in the deliverables remain with us, and the Client may use them for review and testing purposes only.\n(d) Third-party and open-source components remain subject to their own licences. Drafts, source files, working files and unused concepts are not included unless expressly listed.\n(e) This clause 8 is the parties\' agreement on copyright for the purposes of section 15 of the Copyright Ordinance (Cap. 528) and excludes any other right or exclusive licence the Client might otherwise have under that section.',
        'prop_zh': '(a) 本公司既有之素材、技術知識、工具、程式庫、框架、範本及軟件產品（包括 EC-Share），以及項目期間開發之任何通用元件（「本公司素材」），其一切知識產權均歸本公司所有。\n(b) 在客戶付清所有應付款項之前提下，本公司將專為客戶製作並列於本報價單之最終訂製交付物之版權轉讓予客戶，並授予客戶非獨家、永久、不可轉讓之許可，僅可作為該等交付物之一部分使用其中所含之本公司素材。\n(c) 全數付款前，交付物之一切權利仍歸本公司所有，客戶只可作審閱及測試用途。\n(d) 第三方及開源元件受其各自之授權條款約束。除已明確列出外，草稿、原始檔、工作檔及未採用之方案均不包括在內。\n(e) 本第 8 條為雙方就《版權條例》（第 528 章）第 15 條之版權安排所作之協議，並排除客戶根據該條可能享有之任何其他權利或獨家特許。',
    },
    {
        'no': 9, 'en_title': 'Software Licences and Online Services', 'zh_title': '軟件授權及網上服務',
        'word_en': 'Software, subscriptions and hosted services (including EC-Share) are licensed, not sold, under our terms of service at easecity.hk/legal/terms, which form part of this agreement. Except to the extent permitted by law, the Client must not copy, resell, sublicense, reverse engineer or decompile them, or circumvent any licence control.',
        'word_zh': '軟件產品、訂閱及寄存服務（包括 EC-Share）屬授權使用而非出售，並受 easecity.hk/legal/terms 所載之服務條款約束，該等條款構成本協議之一部分。除法律許可之範圍外，客戶不得複製、轉售、再授權、反向工程或反編譯該等軟件或服務，亦不得規避任何授權控制。',
    },
    {
        'no': 10, 'en_title': 'Third-Party Costs', 'zh_title': '第三方費用',
        'word_en': 'Hosting, domains, licences, stock assets, app-store accounts, API and payment-gateway fees and other third-party charges are excluded unless expressly listed, are payable by the Client, and are subject to the relevant third party\'s terms and pricing, which may change. We are not responsible for any third-party service, including its availability, performance or acts.',
        'word_zh': '寄存、網域、授權、圖片素材、應用程式商店帳戶、API 及支付閘道等第三方費用，除已明確列出外均不包括在內，由客戶支付，並受相關第三方之條款及價格約束，該等價格或會變動。本公司不就任何第三方服務負責，包括其可用性、表現或行為。',
    },
    {
        'no': 11, 'en_title': 'Warranty', 'zh_title': '保證', 'solicitor': True,
        'word_en': 'We will perform the services with reasonable skill and care. For ⟦30 days⟧ after acceptance, we will correct free of charge any defect that causes a deliverable to fail materially to conform to the agreed scope. This warranty does not cover issues caused by changes made by anyone other than us, by third-party products or services, by misuse, or by the Client\'s environment. To the extent permitted by law, all other warranties and conditions, express or implied, are excluded. We do not warrant that any deliverable will be error-free, operate without interruption or achieve any particular business result.',
        'word_zh': '本公司將以合理技能及謹慎提供服務。驗收後⟦30 天⟧內，如交付物因缺陷而與協定範圍有重大不符，本公司將免費修正。此保證不涵蓋因本公司以外人士之修改、第三方產品或服務、不當使用或客戶環境所引致之問題。在法律許可範圍內，一切其他明示或默示之保證及條件均予排除。本公司不保證任何交付物毫無錯誤、運作不會中斷或能達致任何特定業務成果。',
        'prop_en': 'We will perform the services with reasonable skill and care. For ⟦30 days⟧ after acceptance (whether confirmed or deemed under clause 7), we will correct free of charge any defect, reported to us in writing within that period, that causes a deliverable to fail materially to conform to the agreed scope. This warranty does not cover issues caused by changes made by anyone other than us, by third-party products or services, by misuse, or by the Client\'s environment. To the extent permitted by law, all other warranties and conditions, express or implied, are excluded. We do not warrant that any deliverable will be error-free, operate without interruption or achieve any particular business result.',
        'prop_zh': '本公司將以合理技能及謹慎提供服務。驗收（不論經確認或根據第 7 條視為驗收）後⟦30 天⟧內，如客戶於該期間內以書面報告交付物因缺陷而與協定範圍有重大不符，本公司將免費修正。此保證不涵蓋因本公司以外人士之修改、第三方產品或服務、不當使用或客戶環境所引致之問題。在法律許可範圍內，一切其他明示或默示之保證及條件均予排除。本公司不保證任何交付物毫無錯誤、運作不會中斷或能達致任何特定業務成果。',
    },
    {
        'no': 12, 'en_title': 'Limitation of Liability', 'zh_title': '責任限制', 'solicitor': True,
        'word_en': 'To the extent permitted by law: (a) our total liability arising out of or in connection with this quotation, whether in contract, tort (including negligence) or otherwise, is limited to ⟦the fees actually paid by the Client under this quotation⟧; and (b) we are not liable for any loss of profit, revenue, business, goodwill, anticipated savings or data, or for any indirect, special or consequential loss. The Client is responsible for keeping its own backups. Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or for any other liability that cannot lawfully be limited.',
        'word_zh': '在法律許可範圍內：(a) 本公司就本報價單所產生或與之相關之全部責任總額，不論基於合約、侵權（包括疏忽）或其他原因，以⟦客戶根據本報價單實際已付之費用⟧為上限；及 (b) 本公司不就任何利潤、收入、業務、商譽、預期節省或數據之損失，或任何間接、特殊或相應損失負責。客戶須自行備份其數據。本條款並不限制因疏忽導致死亡或人身傷害之責任、欺詐之責任，或任何依法不能限制之責任。',
        'prop_en': 'To the extent permitted by law: (a) our total liability arising out of or in connection with this agreement, whether in contract, tort (including negligence), breach of statutory duty or otherwise, is limited to ⟦the fees actually paid by the Client under this quotation⟧; and (b) we are not liable for any loss of profit, revenue, business, goodwill, anticipated savings or data, or for any indirect, special or consequential loss. The Client is responsible for keeping its own backups. Nothing in these terms limits or excludes liability for death or personal injury caused by negligence, for fraud or fraudulent misrepresentation, or for any other liability that cannot lawfully be limited or excluded.',
        'prop_zh': '在法律許可範圍內：(a) 本公司就本協議所產生或與之相關之全部責任總額，不論基於合約、侵權（包括疏忽）、違反法定責任或其他原因，以⟦客戶根據本報價單實際已付之費用⟧為上限；及 (b) 本公司不就任何利潤、收入、業務、商譽、預期節省或數據之損失，或任何間接、特殊或相應損失負責。客戶須自行備份其數據。本條款並不限制或排除因疏忽導致死亡或人身傷害之責任、欺詐或欺詐性失實陳述之責任，或任何依法不能限制或排除之責任。',
    },
    {
        'no': 13, 'en_title': 'Client Materials and Indemnity', 'zh_title': '客戶素材及彌償',
        'word_en': 'The Client warrants that the materials it supplies (including content, data and trade marks), and our use of them as instructed, do not infringe any third-party right or breach any law. The Client will indemnify us against all claims, losses and costs (including legal fees) arising from those materials, from the Client\'s instructions, or from the Client\'s use of the deliverables in breach of these terms or of any law.',
        'word_zh': '客戶保證其提供之素材（包括內容、數據及商標），以及本公司按其指示使用該等素材，均不侵犯任何第三方權利，亦不違反任何法律。如因該等素材、客戶之指示，或客戶違反本條款或任何法律使用交付物，而引致任何申索、損失及費用（包括法律費用），客戶須向本公司作出彌償。',
    },
    {
        'no': 14, 'en_title': 'Confidentiality and Personal Data', 'zh_title': '保密及個人資料',
        'word_en': 'Each party will keep confidential, and use only for this engagement, the confidential information it receives from the other, except information that is public or must be disclosed by law. Each party will comply with the Personal Data (Privacy) Ordinance (Cap. 486) in handling personal data under this engagement.',
        'word_zh': '雙方須對從另一方取得之機密資料保密，並僅將其用於本次合作，惟已公開或依法須披露之資料除外。雙方處理本次合作所涉之個人資料時，須遵守《個人資料（私隱）條例》（第 486 章）。',
        'prop_en': 'Each party will keep confidential, and use only for this engagement, the confidential information it receives from the other, except information that is or becomes public through no fault of the recipient or that must be disclosed by law. Each party will comply with the Personal Data (Privacy) Ordinance (Cap. 486) in handling personal data under this engagement.',
        'prop_zh': '雙方須對從另一方取得之機密資料保密，並僅將其用於本次合作，惟非因接收方過失而已經或其後公開之資料，或依法須披露之資料除外。雙方處理本次合作所涉之個人資料時，須遵守《個人資料（私隱）條例》（第 486 章）。',
    },
    {
        'no': 15, 'en_title': 'Portfolio', 'zh_title': '作品展示',
        'word_en': 'Unless the Client objects in writing before acceptance, we may name the Client, display its logo and show non-confidential parts of the work in our portfolio and marketing materials.',
        'word_zh': '除客戶於接納前以書面反對外，本公司可於作品集及宣傳資料中提及客戶名稱、展示其標誌及工作中非機密之部分。',
    },
    {
        'no': 16, 'en_title': 'Non-Solicitation', 'zh_title': '不招攬', 'solicitor': True,
        'word_en': 'During this engagement and for ⟦12 months⟧ after it ends, the Client will not, without our written consent, directly or indirectly solicit or engage any of our staff or contractors who worked on it. If the Client does so, it will pay us a fee equal to ⟦30%⟧ of that person\'s first-year annual remuneration.',
        'word_zh': '在本次合作期間及結束後⟦12 個月⟧內，未經本公司書面同意，客戶不得直接或間接招攬或聘用曾參與本次合作之本公司員工或承辦人。如有違反，客戶須向本公司支付相等於該人士首年薪酬⟦30%⟧之費用。',
        'prop_en': 'During this engagement and for ⟦12 months⟧ after it ends, the Client will not, without our written consent, directly or indirectly solicit or engage any of our staff or contractors who worked on it. This does not apply to a person who responds to a general recruitment advertisement not aimed at our staff. If the Client breaches this clause, it will pay us a fee equal to ⟦30%⟧ of the person\'s remuneration for their first 12 months with the Client, meaning the gross salary or fees agreed with the Client plus any guaranteed bonus or allowance. The parties agree that this fee is a reasonable pre-estimate of our loss, including the cost of recruiting and training a replacement and the disruption to our work.',
        'prop_zh': '在本次合作期間及結束後⟦12 個月⟧內，未經本公司書面同意，客戶不得直接或間接招攬或聘用曾參與本次合作之本公司員工或承辦人；惟回應並非針對本公司員工之公開招聘廣告而受聘者除外。如客戶違反本條，須向本公司支付相等於該人士受聘於客戶首 12 個月薪酬⟦30%⟧之費用；薪酬指與客戶議定之總薪金或費用，連同任何保證花紅或津貼。雙方同意，該費用為本公司損失之合理預估，包括招聘及培訓替代人員之成本及對本公司工作之影響。',
    },
    {
        'no': 17, 'en_title': 'Cancellation and Termination', 'zh_title': '取消及終止', 'solicitor': True,
        'word_en': 'The Client may cancel by written notice at any time after acceptance, including where no deposit is payable. On cancellation, the Client must pay for (a) all work performed up to the cancellation date, valued by the milestones or rates stated in this quotation or, if none are stated, at our then-current rates, and (b) all third-party costs approved by the Client that we have committed to and cannot cancel or recover. Amounts already paid are credited against these sums, so nothing is charged twice; a deposit is not refunded even if it exceeds them. We may terminate immediately by written notice if the Client fails to pay any amount within ⟦14 days⟧ after its due date, materially breaches these terms, or becomes insolvent. Clauses 5, 8, 12, 13, 14, 16 and 19 survive termination.',
        'word_zh': '客戶於接納後可隨時以書面通知取消，包括毋須支付訂金之項目。取消時，客戶須支付：(a) 截至取消日已完成之所有工作，按本報價單列明之里程碑或收費率計算；如未有列明，則按本公司當時收費計算；及 (b) 經客戶批准、本公司已承諾且無法取消或收回之一切第三方費用。客戶已付之款項將用作抵扣上述款項，不會重複收費；惟訂金即使高於上述款項，亦不予退還。如客戶於任何款項到期日後⟦14 天⟧內仍未付款、嚴重違反本條款或無力償債，本公司可即時以書面通知終止合作。第 5、8、12、13、14、16 及 19 條於終止後繼續有效。',
        'prop_en': 'The Client may cancel by written notice at any time after acceptance, including where no deposit is payable. On cancellation, the Client must pay for (a) all work performed up to the cancellation date, valued by the milestones or rates stated in this quotation or, if none are stated, at our then-current rates, and (b) all third-party costs approved by the Client that we have committed to and cannot cancel or recover. Amounts already paid are credited against these sums, so nothing is charged twice; a deposit is not refunded even if it exceeds them. We may terminate immediately by written notice if the Client fails to pay any amount within ⟦14 days⟧ after its due date, commits a material breach of these terms that is not remedied within ⟦14 days⟧ of our written notice, or becomes insolvent, enters liquidation or makes an arrangement with its creditors. Clauses 4, 5, 8, 12, 13, 14, 16, 17 and 19, and any rights accrued before termination, survive termination.',
        'prop_zh': '客戶於接納後可隨時以書面通知取消，包括毋須支付訂金之項目。取消時，客戶須支付：(a) 截至取消日已完成之所有工作，按本報價單列明之里程碑或收費率計算；如未有列明，則按本公司當時收費計算；及 (b) 經客戶批准、本公司已承諾且無法取消或收回之一切第三方費用。客戶已付之款項將用作抵扣上述款項，不會重複收費；惟訂金即使高於上述款項，亦不予退還。如客戶於任何款項到期日後⟦14 天⟧內仍未付款、嚴重違反本條款且於本公司書面通知後⟦14 天⟧內未予補救，或無力償債、進入清盤或與債權人達成任何債務安排，本公司可即時以書面通知終止合作。第 4、5、8、12、13、14、16、17 及 19 條，以及終止前已產生之任何權利，於終止後繼續有效。',
    },
    {
        'no': 18, 'en_title': 'Force Majeure', 'zh_title': '不可抗力',
        'word_en': 'We are not liable for any delay or failure caused by events beyond our reasonable control, including natural disasters, typhoon or black rainstorm warnings, epidemics, government action, utility, internet or platform outages and cyber-attacks.',
        'word_zh': '如因超出本公司合理控制範圍之事件，包括天災、颱風或黑色暴雨警告、疫症、政府行為、電力、互聯網或平台故障及網絡攻擊，導致延誤或未能履行，本公司概不負責。',
        'prop_en': 'We are not liable for any delay or failure caused by events beyond our reasonable control, including natural disasters, typhoon or black rainstorm warnings, epidemics, government action, utility, internet or platform outages and cyber-attacks. If such an event continues for more than ⟦60 days⟧, either party may terminate by written notice, and the Client will pay for the work performed up to that date.',
        'prop_zh': '如因超出本公司合理控制範圍之事件，包括天災、颱風或黑色暴雨警告、疫症、政府行為、電力、互聯網或平台故障及網絡攻擊，導致延誤或未能履行，本公司概不負責。如該事件持續超過⟦60 天⟧，任何一方均可以書面通知終止合作，客戶須支付截至當日已完成之工作。',
    },
    {
        'no': 19, 'en_title': 'Governing Law and General', 'zh_title': '管轄法律及一般條款',
        'word_en': 'This agreement is governed by the laws of the Hong Kong Special Administrative Region, and the parties submit to the exclusive jurisdiction of the Hong Kong courts. A person who is not a party has no right under the Contracts (Rights of Third Parties) Ordinance (Cap. 623) to enforce any of these terms. If any provision is held invalid or unenforceable, the remaining provisions continue in full force. No failure or delay in exercising a right operates as a waiver of it. If the English and Chinese versions are inconsistent, the English version prevails.',
        'word_zh': '本協議受香港特別行政區法律管轄，雙方接受香港法院之專屬司法管轄。非本協議一方之人士，無權根據《合約（第三者權利）條例》（第 623 章）強制執行本條款任何部分。如任何條文被裁定無效或不可強制執行，其餘條文仍具十足效力。任何一方未有或延遲行使任何權利，均不構成放棄該權利。本條款之中英文版本如有歧異，概以英文版本為準。',
        'prop_en': 'This agreement is governed by the laws of the Hong Kong Special Administrative Region, and the parties submit to the exclusive jurisdiction of the Hong Kong courts. A person who is not a party has no right under the Contracts (Rights of Third Parties) Ordinance (Cap. 623) to enforce any of these terms. Notices under these terms may be given by email to the address last notified by the recipient. If any provision is held invalid or unenforceable, the remaining provisions continue in full force. No failure or delay in exercising a right operates as a waiver of it. If the English and Chinese versions are inconsistent, the English version prevails.',
        'prop_zh': '本協議受香港特別行政區法律管轄，雙方接受香港法院之專屬司法管轄。非本協議一方之人士，無權根據《合約（第三者權利）條例》（第 623 章）強制執行本條款任何部分。本條款下之通知可以電郵發送至收件人最後通知之電郵地址。如任何條文被裁定無效或不可強制執行，其餘條文仍具十足效力。任何一方未有或延遲行使任何權利，均不構成放棄該權利。本條款之中英文版本如有歧異，概以英文版本為準。',
    },
]

# Deal changes approved by EaseCity on 2026-12-09 and live (base -> word),
# still subject to solicitor review. One set of T&C; each quotation's Payment
# Terms separate standard clients from approved corporate (PO) clients.
APPROVED = [
    {'clause': '2', 'flags': ['TERM'], 'what_en': 'A purchase order that states our quotation number and matches scope, price and payment terms is acceptance — no signed quotation needed. A PO that differs (e.g. 60-day terms against our 30) is not acceptance; work starts only after the difference is agreed in writing. Other terms printed on a PO do not apply.', 'what_zh': '註明報價單編號、且範圍、金額及付款條件相符之採購單即屬接納，毋須簽回報價單。不符之採購單（例如寫 60 日而報價為 30 日）不構成接納，須以書面確認差異後才開工。採購單上印列之其他條款不適用。'},
    {'clause': '3', 'flags': [], 'what_en': 'Timelines start on the latest of acceptance, receipt of any deposit, and receipt of the materials needed to start — so no-deposit projects start on a matching PO plus materials.', 'what_zh': '工期自接納、收到訂金（如有）及收齊開工資料三者中最後發生之日起計——免首期項目以相符採購單及資料齊備起計。'},
    {'clause': '4', 'flags': ['PAY'], 'what_en': "Each quotation's Payment Terms (deposit, invoicing point, due date) prevail; the 50% deposit / 14 days applies only if none are stated. Where we invoice on completion and delivery, we may invoice on delivery without waiting for acceptance.", 'what_zh': '以個別報價單之付款條款（訂金、開票時間、付款期限）為準；未有列明時才適用 50% 訂金及 14 天。如於完成並交付時開票，交付後即可開票，毋須等待驗收。'},
    {'clause': '17', 'flags': ['PAY', 'TERM'], 'what_en': "Cancellation applies equally to no-deposit orders: the Client pays for work done (by the quotation's milestones or rates) and third-party costs it approved that cannot be cancelled or recovered; amounts already paid are credited so nothing is charged twice; a deposit stays non-refundable.", 'what_zh': '取消條款同樣適用於免首期訂單：客戶須按報價單之里程碑或收費率支付已完成工作，以及經其批准且無法取消或收回之第三方費用；已付款項須抵扣，不重複收費；訂金仍不予退還。'},
]

# Deal changes (word -> prop). Each is PENDING APPROVAL.
CHANGES = [
    {'clause': '2', 'flags': ['LIAB'], 'what_en': 'Entire-agreement clause also supersedes prior "representations and understandings", not just "discussions".', 'what_zh': '完整協議條款亦取代此前之「陳述及諒解」，不限於「討論」。', 'why_en': 'Reduces the risk of claims based on pre-contract statements. Under the Misrepresentation Ordinance (Cap. 284) s.4 such exclusions must be reasonable — solicitor to confirm.', 'why_zh': '減低客戶以合約前陳述提出申索之風險。根據《失實陳述條例》（第 284 章）第 4 條，此類排除須符合合理性——請律師確認。'},
    {'clause': '2', 'flags': ['TERM'], 'what_en': 'Variations may be agreed by email.', 'what_zh': '修改可經電郵同意。', 'why_en': 'Matches how changes are actually agreed; avoids disputes over whether an email counts as "writing".', 'why_zh': '配合實際以電郵確認修改之做法，避免「書面」是否包括電郵之爭議。'},
    {'clause': '4', 'flags': ['PAY'], 'what_en': 'Withholding-tax gross-up: if an overseas client must withhold tax, it pays extra so we receive the full invoice amount.', 'what_zh': '預扣稅補足：如海外客戶須預扣稅款，須額外支付，確保本公司收足發票全數。', 'why_en': 'Without it, a withholding deduction is our cost.', 'why_zh': '如無此條，預扣稅款由本公司承擔。'},
    {'clause': '5', 'flags': ['PAY'], 'what_en': 'Interest runs "before and after judgment"; recovery costs payable "on demand", legal fees "on a full indemnity basis" (replacing "reasonable") and collection agency fees.', 'what_zh': '利息「判決前後均適用」；追討費用「應要求」支付，法律費用按「全數彌償基準」（取代「合理」）及包括收款代理費用。', 'why_en': 'Courts otherwise usually award costs on the lower party-and-party basis; interest after judgment would otherwise fall to the statutory judgment rate.', 'why_zh': '否則法院一般按較低之「訟費評定」基準判給訟費；判決後利息則按法定判定債項利率計算。'},
    {'clause': '6', 'flags': ['PAY'], 'what_en': 'Remobilisation fee must be "reasonable".', 'what_zh': '重新啟動費用須屬「合理」。', 'why_en': 'A concession, but makes the fee easier to enforce than an open-ended charge.', 'why_zh': '屬讓步，但較無上限之收費更易執行。'},
    {'clause': '7', 'flags': ['PAY', 'LIAB'], 'what_en': 'Full delivery, review and acceptance procedure (see below).', 'what_zh': '完整之交付、審閱及驗收程序（見下文）。', 'why_en': 'Makes clear when the 7 days start, what the Client must do, and how acceptance relates to the warranty.', 'why_zh': '清楚列明 7 天何時起計、客戶須做甚麼，以及驗收與保證之關係。'},
    {'clause': '8(c)', 'flags': [], 'what_en': 'Before full payment the Client may use deliverables for "review and testing" (was "review" only).', 'what_zh': '全數付款前，客戶可將交付物用於「審閱及測試」（原為僅可審閱）。', 'why_en': 'Clients need to test before sign-off; "review only" is breached by normal UAT.', 'why_zh': '客戶驗收前需測試；「只可審閱」會令正常驗收測試構成違約。'},
    {'clause': '11', 'flags': ['LIAB'], 'what_en': 'Warranty runs from confirmed or deemed acceptance and covers defects reported in writing within the 30 days.', 'what_zh': '保證自確認或視為驗收起計，涵蓋於 30 天內以書面報告之缺陷。', 'why_en': 'Closes the gap between deemed acceptance and the warranty; sets a clear reporting deadline.', 'why_zh': '銜接視為驗收與保證期，並設清晰之報告期限。'},
    {'clause': '12', 'flags': ['LIAB'], 'what_en': 'Cap also covers "breach of statutory duty" and the whole agreement; carve-out now says "limits or excludes" and adds fraudulent misrepresentation.', 'what_zh': '責任上限亦涵蓋「違反法定責任」及整份協議；例外改為「限制或排除」並加入欺詐性失實陳述。', 'why_en': 'Wider cap protects us; the carve-out must also cover exclusions or clause 12(b) risks failing the reasonableness test under the Control of Exemption Clauses Ordinance (Cap. 71).', 'why_zh': '較廣之上限保障本公司；例外須同時涵蓋「排除」，否則第 12(b) 條或未能通過《管制免責條款條例》（第 71 章）之合理性測試。'},
    {'clause': '14', 'flags': ['LIAB'], 'what_en': 'Public-information exception only applies if it became public "through no fault of the recipient".', 'what_zh': '已公開資料之例外，只適用於「非因接收方過失」而公開之資料。', 'why_en': 'Stops a party relying on a leak it caused itself.', 'why_zh': '防止一方以自己造成之洩露作為免責理由。'},
    {'clause': '16', 'flags': ['PAY'], 'what_en': 'Fee basis defined (gross salary or fees for the first 12 months with the Client, plus guaranteed bonus/allowance); stated as a reasonable pre-estimate of loss; carve-out for general job adverts.', 'what_zh': '界定費用計算基礎（受聘於客戶首 12 個月之總薪金或費用，連同保證花紅／津貼）；列明為損失之合理預估；豁免回應公開招聘廣告者。', 'why_en': 'An undefined base invites argument; the pre-estimate wording and the advert carve-out make the clause less likely to be struck down as a penalty or an unreasonable restraint.', 'why_zh': '計算基礎不清易生爭議；「合理預估」字眼及招聘廣告豁免，可減低條款被裁定為罰款或不合理限制之風險。'},
    {'clause': '17', 'flags': ['TERM', 'PAY'], 'what_en': 'For breach (other than non-payment) we must give 14 days to remedy before terminating; insolvency expanded to liquidation and creditor arrangements; clauses 4 and 17 and accrued rights survive termination.', 'what_zh': '因違約（未付款除外）終止前，須給予 14 天補救期；無力償債擴展至清盤及債務安排；第 4、17 條及已產生之權利於終止後繼續有效。', 'why_en': 'The cure period is a concession that makes our termination harder to challenge; survival of clause 4 and accrued rights keeps unpaid invoices collectable after termination.', 'why_zh': '補救期屬讓步，但令本公司之終止較難被質疑；第 4 條及已產生權利之延續，確保終止後仍可追討未付發票。'},
    {'clause': '18', 'flags': ['TERM', 'PAY'], 'what_en': 'Either party may terminate if force majeure lasts more than 60 days; the Client pays for work done to that date.', 'what_zh': '不可抗力持續超過 60 天，任何一方可終止；客戶須支付截至當日已完成之工作。', 'why_en': 'Without a long-stop the agreement could be suspended indefinitely with no payment for work done.', 'why_zh': '如無期限，協議或被無限期暫停而已完成工作亦未獲付款。'},
    {'clause': '19', 'flags': ['TERM'], 'what_en': 'Notices (including termination notices) may be given by email.', 'what_zh': '通知（包括終止通知）可以電郵發送。', 'why_en': 'Removes doubt over whether an emailed termination notice is valid.', 'why_zh': '消除以電郵發出終止通知是否有效之疑問。'},
]

# Where the baseline EN and ZH did not say the same thing, and how `word` aligns them.
CONSISTENCY = [
    ('2', 'EN let the Client\'s purchase-order terms be superseded outright; ZH said they apply only if we agree in writing.', 'Both now say PO terms do not apply unless we agree in writing (EN brought in line with ZH; gives us an option, no new obligation).'),
    ('6', 'EN: we "charge" a remobilisation fee; ZH: a fee "may" be charged (或須另收).', 'Both: we may charge a remobilisation fee.'),
    ('7', 'EN: "two rounds"; ZH: "up to two rounds" (最多兩輪).', 'Both: "up to two rounds" — same practical effect.'),
    ('10', 'EN excluded responsibility for "any third-party service"; ZH only for its "availability or acts".', 'Both: not responsible for any third-party service, including availability, performance or acts (ZH brought in line with EN).'),
    ('16', 'EN: "annual remuneration"; ZH: 年薪 (annual salary only, narrower).', 'ZH now 薪酬 (remuneration). The proposed clause defines the base in both.'),
    ('18', 'EN: "platform outages"; ZH: 第三方平台故障 (third-party platforms only).', 'ZH now 平台故障.'),
    ('5', 'ZH 收數費用 (colloquial).', 'ZH 收款費用 / 收款代理費用 — same meaning, formal register.'),
]

PREVAILING = {
    'en': 'Clause 19 says the English version prevails. Quotations are issued in one language, so a client receiving the Chinese PDF is bound by an English text it has not been given. Options for the solicitor: (1) keep English as prevailing and print or link the English terms with every Chinese quotation; or (2) make the language of the issued quotation prevail. Recommended: option (1), with the English terms published at a fixed URL.',
    'zh': '第 19 條訂明以英文版本為準。報價單只以單一語言發出，收到中文 PDF 之客戶，實際受一份未獲提供之英文文本約束。請律師考慮：(1) 維持以英文為準，並於每份中文報價單附上或連結英文條款；或 (2) 以所發出報價單之語言為準。建議採用 (1)，並將英文條款刊登於固定網址。',
}

# The three highest-risk points, in EaseCity's order of priority.
SOLICITOR_FOCUS = [
    ('17', 'How much may be kept on cancellation: payment for work done by milestones or rates, approved third-party costs, and a deposit that is not refunded even if it exceeds the work done — enforceability and penalty risk.',
     '取消時可保留多少款項：按里程碑或收費率計算之已完成工作、已批准之第三方費用，以及即使高於已完成工作亦不退還之訂金——可執行性及罰款風險。'),
    ('11–12', 'The liability cap and exclusions, including the exclusion of implied terms (see clause notes).',
     '責任上限及免責範圍，包括排除默示條款（見條文附註）。'),
    ('16', 'The 12-month non-solicitation period and the 30% fee (see clause notes).',
     '12 個月不招攬期及 30% 費用（見條文附註）。'),
]

RECORDS = [
    ('The quotation and the T&C version it was issued with (the system freezes the T&C on each quote when it is first sent or accepted).', '報價單及其發出時之條款版本（系統於報價單首次發出或接納時凍結條款）。'),
    ("The client's purchase order (its number is recorded on the quote and printed on the invoice).", '客戶採購單（編號記錄於報價單並印於發票）。'),
    ('The delivery email (it starts the review period and is the invoicing point for PO clients).', '交付電郵（審閱期由此起計，亦為採購單客戶之開票時點）。'),
    ('The invoice showing the PO number, and the receipt.', '列有採購單編號之發票及收據。'),
]

SOLICITOR_NOTES = {
    17: ('Cancellation: whether retaining the deposit when it exceeds the value of work done, and charging approved third-party costs, would be upheld, or treated as a penalty.',
         '取消：當訂金高於已完成工作價值時保留訂金，以及收取已批准之第三方費用，會否獲支持，抑或被視為罰款。'),
    11: ('Warranty and exclusion of implied terms: check against the Supply of Services (Implied Terms) Ordinance (Cap. 457) and the reasonableness test in the Control of Exemption Clauses Ordinance (Cap. 71), including for clients who may deal as consumers.',
         '保證及排除默示條款：請按《服務提供（隱含條款）條例》（第 457 章）及《管制免責條款條例》（第 71 章）之合理性測試審閱，包括或屬以消費者身分交易之客戶。'),
    12: ('Liability cap at fees paid and the exclusion of lost profits and data: reasonableness under Cap. 71 s.3, given our bargaining position and insurance; whether the cap should instead be the total quotation value.',
         '以已付費用為責任上限及排除利潤及數據損失：按第 71 章第 3 條，因應議價能力及保險情況之合理性；上限是否改為報價總額。'),
    16: ('Non-solicitation: enforceability as a restraint of trade (12 months, staff who worked on the engagement) and whether the 30% fee would be treated as a penalty; Hong Kong courts have referred to the UK Supreme Court\'s approach in Cavendish v Makdessi [2015] — solicitor to confirm the current position.',
         '不招攬：作為限制貿易條款之可執行性（12 個月、限參與本次合作之員工），以及 30% 費用會否被視為罰款；香港法院曾參考英國最高法院 Cavendish v Makdessi [2015] 之處理方式——請律師確認現行立場。'),
}
