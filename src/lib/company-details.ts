import { prisma } from '@/lib/db'

/**
 * Company payment details for quotes/receipts — stored in SiteSetting so the
 * team can update them from the admin settings page without a code change.
 * Bank account name must match the BR exactly; the company name is the full
 * registered name from the Business Registration.
 *
 * Keys (SiteSetting.key):
 *   pay:companyName    — full BR name, e.g. "EaseCity Technologies Limited"
 *   pay:companyBrNo    — BR number, e.g. "1234567" (optional, printed as BR No.)
 *   pay:companyAddress — registered address (printed under the client block? No — company block)
 *   pay:bankName       — e.g. "The Hongkong and Shanghai Banking Corporation (HSBC)"
 *   pay:accountName    — account name, MUST match BR
 *   pay:accountNumber  — e.g. "XXX-XXXXXX-XXX"
 *   pay:fpsId          — FPS ID / proxy (phone, email or FPS ID), optional
 *   pay:paymentTerms   — overrides T&C clause 4 when set, e.g. "50% deposit on acceptance; balance within 14 days of invoice"
 *   pay:hideAddress    — "true" leaves the address off the PDF letterhead
 */

export interface CompanyPayDetails {
  companyName: string
  companyBrNo: string | null
  companyAddress: string | null
  bankName: string | null
  accountName: string | null
  accountNumber: string | null
  fpsId: string | null
  paymentTerms: string
  termsAndConditions: string | null
  showAddress: boolean
  companyChopUrl: string | null // scanned company chop (PNG, transparent) — drawn on chop-version PDFs
  contactName: string | null // sales contact printed on the quote ("Frankie Lam")
  contactEmail: string | null // sales contact email (e.g. frankielam@easecity.hk)
  contactTitle: string | null // sales contact job title (printed under our signature line)
}

/** Fallbacks when admin settings are empty — clearly placeholder values. */
const DEFAULTS: CompanyPayDetails = {
  companyName: 'EaseCity Technologies Limited',
  companyBrNo: null,
  companyAddress: null,
  bankName: 'HSBC',
  accountName: 'EaseCity Technologies Limited',
  accountNumber: 'XXX-XXXXXX-XXX',
  fpsId: null,
  paymentTerms: '50% deposit on acceptance; balance within 14 days of invoice',
  termsAndConditions: null,
  showAddress: true,
  companyChopUrl: null,
  contactName: null,
  contactEmail: null,
  contactTitle: null,
}

/** Default T&C (used when pay:termsAndConditions is unset), one document
 *  language each. Format read by the PDF renderer: clauses separated by a
 *  blank line; a clause's first line is its heading, the rest is the body.
 *  A blank-line paragraph without a heading (the definitions line) renders as
 *  plain text. Clause numbers are cross-referenced in clauses 8(e) and 17 —
 *  renumber them together.
 *  Drafted for a Hong Kong company; have a HK solicitor review before relying
 *  on it (Cap. 71 reasonableness applies to clauses 11–12). */
export const DEFAULT_TERMS_EN = `In these terms, "we", "us" and "our" mean EaseCity Technologies Limited, and "the Client" means the person or company to whom this quotation is addressed.

1. Validity
This quotation is valid until the "Valid Until" date stated or, if none is stated, for one month from its date of issue. After that, prices, scope and availability must be reconfirmed by us in writing. We may correct any clerical, typographical or arithmetical error in this quotation.

2. Acceptance and Entire Agreement
The Client accepts this quotation by signing it (by hand or electronically), confirming it online, or paying any amount under it. The parties agree that electronic signatures and records are binding, as recognised by the Electronic Transactions Ordinance (Cap. 553). On acceptance, this quotation and these terms constitute the entire agreement between the parties and supersede all prior negotiations, representations and understandings, and any terms in the Client's purchase order or similar document. Any variation must be agreed in writing (email suffices) by both parties.

3. Scope and Changes
Only the services and deliverables expressly listed in this quotation are included. Any additional work, including work arising from changed requirements, new features or extra content, will be treated as a change request and quoted separately; we are not obliged to start it until it is agreed in writing. Timelines are estimates and run from the later of our receipt of the deposit and our receipt of all materials required from the Client.

4. Fees and Payment
Unless the Payment Terms in this quotation state otherwise, 50% of the total is payable on acceptance as a non-refundable deposit, and the balance within 14 days of the date of our invoice. All bank charges are borne by the Client. Prices exclude any taxes or duties imposed outside Hong Kong; if any tax must be withheld from a payment, the Client will pay such additional amount as ensures that we receive the full amount invoiced. All payments must be made in full, without set-off or deduction.

5. Late Payment
Overdue amounts bear interest at 1.5% per month, accruing daily from the due date until the date of actual payment, both before and after judgment. While any amount is overdue, we may, on 7 days' written notice and without liability, suspend work, delivery, hosting, licences or access to any service, and any affected timeline will be extended accordingly. The Client will reimburse on demand our costs of recovering overdue amounts, including legal fees on a full indemnity basis and collection agency fees.

6. Client Responsibilities
The Client will provide timely instructions, feedback, approvals, access and materials, and will ensure that they are accurate and lawful. Delays caused by the Client or its contractors will extend the timeline and may incur additional fees. If the Client suspends the project for more than 30 days, we may invoice all work performed to date and charge a reasonable remobilisation fee.

7. Revisions and Acceptance
Unless otherwise stated, the price includes two rounds of revisions per deliverable; further revisions are charged at our then-current rates. A deliverable is deemed accepted on the earlier of (a) its use by the Client in a live environment and (b) the expiry of 7 days after delivery, unless within that period the Client notifies us in writing, with reasonable detail, of a material non-conformity with the agreed scope.

8. Intellectual Property
(a) We retain all intellectual property rights in our pre-existing materials, know-how, tools, code libraries, frameworks, templates and software products (including EC-Share), and in any generic components developed during the project ("Our Materials").
(b) Upon our receipt of all amounts due, we assign to the Client the copyright in the final bespoke deliverables created specifically for the Client and listed in this quotation, and grant the Client a non-exclusive, perpetual, non-transferable licence to use Our Materials incorporated in them, solely as part of those deliverables.
(c) Until then, all rights in the deliverables remain with us, and the Client may use them for review and testing only.
(d) Third-party and open-source components remain subject to their own licences. Drafts, source files, working files and unused concepts are not included unless expressly listed.
(e) This clause 8 is the parties' agreement on copyright for the purposes of section 15 of the Copyright Ordinance (Cap. 528) and excludes any other right or exclusive licence the Client might have under that section.

9. Software Licences and Online Services
Software, subscriptions and hosted services (including EC-Share) are licensed, not sold, under our terms of service at easecity.hk/legal/terms, which form part of this agreement. Except to the extent permitted by law, the Client must not copy, resell, sublicense, reverse engineer or decompile them, or circumvent any licence control.

10. Third-Party Costs
Hosting, domains, licences, stock assets, app-store accounts, API and payment-gateway fees and other third-party charges are excluded unless expressly listed, are payable by the Client, and are subject to the relevant third party's terms and pricing, which may change. We are not responsible for the availability, performance or acts of any third-party service.

11. Warranty
We will perform the services with reasonable skill and care. For 30 days after acceptance, we will correct free of charge any defect that causes a deliverable to fail materially to conform to the agreed scope. This warranty does not cover issues caused by changes made by anyone other than us, by third-party products or services, by misuse, or by the Client's environment. To the extent permitted by law, all other warranties and conditions, express or implied, are excluded. We do not warrant that any deliverable will be error-free, operate without interruption or achieve any particular business result.

12. Limitation of Liability
To the extent permitted by law: (a) our total liability arising out of or in connection with this agreement, whether in contract, tort (including negligence), breach of statutory duty or otherwise, is limited to the fees actually paid by the Client under this quotation; and (b) we are not liable for any loss of profit, revenue, business, goodwill, anticipated savings or data, or for any indirect, special or consequential loss. The Client is responsible for keeping its own backups. Nothing in these terms limits or excludes liability for death or personal injury caused by negligence, for fraud or fraudulent misrepresentation, or for any other liability that cannot lawfully be limited or excluded.

13. Client Materials and Indemnity
The Client warrants that the materials it supplies (including content, data and trade marks), and our use of them as instructed, do not infringe any third-party right or breach any law. The Client will indemnify us against all claims, losses and costs (including legal fees) arising from those materials, from the Client's instructions, or from the Client's use of the deliverables in breach of these terms or of any law.

14. Confidentiality and Personal Data
Each party will keep confidential, and use only for this engagement, the confidential information it receives from the other, except information that is or becomes public through no fault of the recipient or that must be disclosed by law. Each party will comply with the Personal Data (Privacy) Ordinance (Cap. 486) in handling personal data under this engagement.

15. Portfolio
Unless the Client objects in writing before acceptance, we may name the Client, display its logo and show non-confidential parts of the work in our portfolio and marketing materials.

16. Non-Solicitation
During this engagement and for 12 months after it ends, the Client will not, without our written consent, directly or indirectly solicit or engage any of our staff or contractors involved in it. If the Client does so, it will pay us, as a reasonable pre-estimate of our loss, a fee equal to 30% of that person's remuneration for their first year with the Client.

17. Cancellation and Termination
The Client may cancel by written notice. On cancellation, we retain the deposit, and the Client must pay for all work performed up to the cancellation date at our then-current rates (to the extent this exceeds the deposit), together with all third-party costs already committed. We may terminate immediately by written notice if the Client fails to pay any amount within 14 days after its due date, commits a material breach of these terms that is not remedied within 14 days of our notice, or becomes insolvent, enters liquidation or makes an arrangement with its creditors. Clauses 4, 5, 8, 12, 13, 14, 16, 17 and 19, and any rights accrued before termination, survive termination.

18. Force Majeure
We are not liable for any delay or failure caused by events beyond our reasonable control, including natural disasters, typhoon or black rainstorm warnings, epidemics, government action, utility, internet or platform outages and cyber-attacks. If such an event continues for more than 60 days, either party may terminate by written notice, and the Client will pay for the work performed up to that date.

19. Governing Law and General
This agreement is governed by the laws of the Hong Kong Special Administrative Region, and the parties submit to the exclusive jurisdiction of the Hong Kong courts. A person who is not a party has no right under the Contracts (Rights of Third Parties) Ordinance (Cap. 623) to enforce any of these terms. Notices may be given by email to the address last notified by the recipient. If any provision is held invalid or unenforceable, the remaining provisions continue in full force. No failure or delay in exercising a right operates as a waiver of it. If the English and Chinese versions are inconsistent, the English version prevails.`

export const DEFAULT_TERMS_ZH = `本條款中，「本公司」指 EaseCity Technologies Limited；「客戶」指本報價單之收件人士或公司。

1. 有效期
本報價單有效至所列「有效期至」日期；如未列明，則自發出日期起一個月內有效。逾期後，價格、工作範圍及檔期須經本公司書面重新確認。本公司可更正本報價單內任何文書、排印或計算錯誤。

2. 接納及完整協議
客戶以親筆或電子方式簽署、經網上確認，或支付本報價單下任何款項，即視為接納本報價單。雙方同意，電子簽署及電子紀錄具約束力，並獲《電子交易條例》（第 553 章）承認。一經接納，本報價單連同本條款即構成雙方之完整協議，並取代雙方此前一切磋商、陳述及諒解，以及客戶採購單或類似文件所載之任何條款。任何修改須經雙方以書面（包括電郵）同意。

3. 工作範圍及變更
本報價單僅包括明確列出之服務及交付項目。任何額外工作，包括因需求變更、新增功能或額外內容而產生之工作，均視作變更要求並另行報價；在書面同意前，本公司並無責任開展該等工作。時間表僅屬估算，自本公司收到訂金及收齊客戶所需全部資料之日（以較後者為準）起計。

4. 費用及付款
除本報價單「付款條款」另有說明外，總額之 50% 須於接納時繳付，作為不可退還之訂金；餘額須於本公司發票日期起 14 天內付清。一切銀行手續費由客戶承擔。價格不包括香港以外徵收之任何稅項或關稅；如任何款項須依法預扣稅款，客戶須額外支付相應款項，確保本公司收足發票全數。所有款項須全數支付，不得抵銷或扣減。

5. 逾期付款
逾期款項自到期日起按每月 1.5% 計息，按日累計，直至實際付款日為止，判決前後均適用。如有任何款項逾期，本公司可於發出 7 天書面通知後暫停工作、交付、寄存、授權或任何服務之使用權，而毋須承擔任何責任，受影響之時間表亦相應順延。客戶須應要求償付本公司追討逾期款項之費用，包括按全數彌償基準計算之法律費用及收款代理費用。

6. 客戶責任
客戶須適時提供指示、意見、批核、登入權限及素材，並確保其準確及合法。因客戶或其承辦商導致之延誤，時間表將相應順延，並可能產生額外費用。如客戶暫停項目超過 30 天，本公司可就截至當日已完成之工作開出發票，並收取合理之重新啟動費用。

7. 修改及驗收
除另有說明外，報價已包括每項交付物兩輪修改；額外修改按本公司當時收費另計。交付物於下列較早之日期視為已獲驗收：(a) 客戶將其正式上線使用之日；及 (b) 交付後滿 7 天之日；除非客戶已於該期間內以書面合理詳細地通知本公司，交付物與協定範圍有重大不符。

8. 知識產權
(a) 本公司既有之素材、技術知識、工具、程式庫、框架、範本及軟件產品（包括 EC-Share），以及項目期間開發之任何通用元件（「本公司素材」），其一切知識產權均歸本公司所有。
(b) 本公司收到全數應付款項後，即將專為客戶製作並列於本報價單之最終訂製交付物之版權轉讓予客戶，並授予客戶非獨家、永久、不可轉讓之許可，僅可作為該等交付物之一部分使用其中所含之本公司素材。
(c) 在此之前，交付物之一切權利仍歸本公司所有，客戶只可作審閱及測試用途。
(d) 第三方及開源元件受其各自之授權條款約束。除已明確列出外，草稿、原始檔、工作檔及未採用之方案均不包括在內。
(e) 本第 8 條為雙方就《版權條例》（第 528 章）第 15 條之版權安排所作之協議，並排除客戶根據該條可能享有之任何其他權利或獨家特許。

9. 軟件授權及網上服務
軟件產品、訂閱及寄存服務（包括 EC-Share）屬授權使用而非出售，並受 easecity.hk/legal/terms 所載之服務條款約束，該等條款構成本協議之一部分。除法律許可之範圍外，客戶不得複製、轉售、再授權、反向工程或反編譯該等軟件或服務，亦不得規避任何授權控制。

10. 第三方費用
寄存、網域、授權、圖片素材、應用程式商店帳戶、API 及支付閘道等第三方費用，除已明確列出外均不包括在內，由客戶支付，並受相關第三方之條款及價格約束，該等價格或會變動。本公司不就任何第三方服務之可用性、表現或行為負責。

11. 保證
本公司將以合理技能及謹慎提供服務。驗收後 30 天內，如交付物因缺陷而與協定範圍有重大不符，本公司將免費修正。此保證不涵蓋因本公司以外人士之修改、第三方產品或服務、不當使用或客戶環境所引致之問題。在法律許可範圍內，一切其他明示或默示之保證及條件均予排除。本公司不保證任何交付物毫無錯誤、運作不會中斷或能達致任何特定業務成果。

12. 責任限制
在法律許可範圍內：(a) 本公司就本協議所產生或與之相關之全部責任總額，不論基於合約、侵權（包括疏忽）、違反法定責任或其他原因，以客戶根據本報價單實際已付之費用為上限；及 (b) 本公司不就任何利潤、收入、業務、商譽、預期節省或數據之損失，或任何間接、特殊或相應損失負責。客戶須自行備份其數據。本條款並不限制或排除因疏忽導致死亡或人身傷害之責任、欺詐或欺詐性失實陳述之責任，或任何依法不能限制或排除之責任。

13. 客戶素材及彌償
客戶保證其提供之素材（包括內容、數據及商標），以及本公司按其指示使用該等素材，均不侵犯任何第三方權利，亦不違反任何法律。如因該等素材、客戶之指示，或客戶違反本條款或任何法律使用交付物，而引致任何申索、損失及費用（包括法律費用），客戶須向本公司作出彌償。

14. 保密及個人資料
雙方須對從另一方取得之機密資料保密，並僅將其用於本次合作，惟非因接收方過失而已經或其後公開之資料，或依法須披露之資料除外。雙方處理本次合作所涉之個人資料時，須遵守《個人資料（私隱）條例》（第 486 章）。

15. 作品展示
除客戶於接納前以書面反對外，本公司可於作品集及宣傳資料中提及客戶名稱、展示其標誌及工作中非機密之部分。

16. 不招攬
在本次合作期間及結束後 12 個月內，未經本公司書面同意，客戶不得直接或間接招攬或聘用曾參與本次合作之本公司員工或承辦人。如有違反，客戶須向本公司支付相等於該人士受聘於客戶首年薪酬 30% 之費用，作為本公司損失之合理預估。

17. 取消及終止
客戶可以書面通知取消。取消時，本公司保留訂金，客戶並須按本公司當時收費，支付截至取消日已完成之所有工作（以超出訂金之部分為限）及已承諾之一切第三方費用。如客戶於任何款項到期日後 14 天內仍未付款、嚴重違反本條款且於本公司通知後 14 天內未予補救，或無力償債、進入清盤或與債權人達成任何債務安排，本公司可即時以書面通知終止合作。第 4、5、8、12、13、14、16、17 及 19 條，以及終止前已產生之任何權利，於終止後繼續有效。

18. 不可抗力
如因超出本公司合理控制範圍之事件，包括天災、颱風或黑色暴雨警告、疫症、政府行為、電力、互聯網或平台故障及網絡攻擊，導致延誤或未能履行，本公司概不負責。如該事件持續超過 60 天，任何一方均可以書面通知終止合作，客戶須支付截至當日已完成之工作。

19. 管轄法律及一般條款
本協議受香港特別行政區法律管轄，雙方接受香港法院之專屬司法管轄。非本協議一方之人士，無權根據《合約（第三者權利）條例》（第 623 章）強制執行本條款任何部分。通知可以電郵發送至收件人最後通知之電郵地址。如任何條文被裁定無效或不可強制執行，其餘條文仍具十足效力。任何一方未有或延遲行使任何權利，均不構成放棄該權利。本條款之中英文版本如有歧異，概以英文版本為準。`

type TextField = Exclude<keyof CompanyPayDetails, 'showAddress'>

const KEYS: Record<TextField, string> = {
  companyName: 'pay:companyName',
  companyBrNo: 'pay:companyBrNo',
  companyAddress: 'pay:companyAddress',
  bankName: 'pay:bankName',
  accountName: 'pay:accountName',
  accountNumber: 'pay:accountNumber',
  fpsId: 'pay:fpsId',
  paymentTerms: 'pay:paymentTerms',
  termsAndConditions: 'pay:termsAndConditions',
  companyChopUrl: 'pay:companyChopUrl',
  contactName: 'pay:contactName',
  contactEmail: 'pay:contactEmail',
  contactTitle: 'pay:contactTitle',
}

export async function getCompanyPayDetails(): Promise<CompanyPayDetails> {
  const rows = await prisma.siteSetting.findMany({
    where: { key: { startsWith: 'pay:' } },
  })
  const map = new Map(rows.map((r) => [r.key, r.value ?? '']))
  const out = { ...DEFAULTS }
  for (const [field, key] of Object.entries(KEYS) as [TextField, string][]) {
    const v = map.get(key)?.trim()
    if (v) out[field] = v
  }
  out.showAddress = map.get('pay:hideAddress') !== 'true'
  return out
}

export async function setCompanyPayDetails(input: { [K in TextField]?: string | null }) {
  const data: { key: string; value: string | null }[] = []
  for (const [field, key] of Object.entries(KEYS) as [TextField, string][]) {
    const v = input[field]
    if (v !== undefined) data.push({ key, value: v || null })
  }
  // Upsert each provided field.
  for (const row of data) {
    await prisma.siteSetting.upsert({
      where: { key: row.key },
      create: row,
      update: { value: row.value },
    })
  }
}
