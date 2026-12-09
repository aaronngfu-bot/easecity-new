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
 *  Clause numbers are cross-referenced in clause 17 — renumber both together.
 *  Drafted for a Hong Kong company; have a HK solicitor review before relying
 *  on it (Cap. 71 reasonableness applies to clauses 11–12). */
export const DEFAULT_TERMS_EN = `1. Validity
Valid until the "Valid Until" date shown, or one month from issue if none is shown. After that, prices, scope and availability must be reconfirmed in writing. We may correct any typographical, clerical or calculation error.

2. Acceptance and Entire Agreement
The Client accepts this quotation by signing it (by hand or electronically), confirming it online, or paying any amount under it. Electronic signatures and records are valid under the Electronic Transactions Ordinance (Cap. 553). Once accepted, this quotation and these terms are the entire agreement between EaseCity Technologies Limited ("we") and the Client, superseding prior discussions and any terms in the Client's purchase order or similar document. Variations must be agreed in writing by both parties.

3. Scope and Changes
Only the services and deliverables expressly listed are included. Any other work, such as changed requirements, new features or extra content, is a change request to be quoted separately; we need not start it until it is agreed in writing. Timelines are estimates and run from receipt of the deposit and all materials required from the Client.

4. Fees and Payment
Unless the Payment Terms on this quotation state otherwise, 50% of the total is due on acceptance as a non-refundable deposit and the balance within 14 days of invoice. Prices exclude bank charges (borne by the Client) and any taxes, duties or withholding imposed outside Hong Kong. Payments must be made in full without set-off or deduction.

5. Late Payment
Overdue amounts bear interest at 1.5% per month, accruing daily until paid. While any amount is overdue we may, on 7 days' written notice and without liability, suspend work, delivery, hosting, licences or access to any service, and timelines extend accordingly. The Client will reimburse our reasonable recovery costs, including legal and collection fees.

6. Client Responsibilities
The Client will provide timely instructions, feedback, approvals, access and materials, and ensure they are accurate and lawful. Delays caused by the Client or its third parties extend the timeline and may incur extra fees. If the Client pauses the project for over 30 days, we may invoice all work done to date and charge a remobilisation fee.

7. Revisions and Acceptance
Unless stated otherwise, the price includes two rounds of revisions per deliverable; further revisions are charged at our then-current rates. A deliverable is accepted on the earlier of its live use by the Client or 7 days after delivery, unless within those 7 days the Client notifies us in writing of a material non-conformity with the agreed scope.

8. Intellectual Property
(a) We retain all intellectual property in our pre-existing materials, know-how, tools, code libraries, frameworks, templates and software products (including EC-Share), and in generic components developed during the project ("Our Materials").
(b) Subject to full payment of all amounts due, we assign to the Client the copyright in the final bespoke deliverables made specifically for it and listed in this quotation, and grant it a non-exclusive, perpetual, non-transferable licence to use Our Materials incorporated in them, solely as part of those deliverables.
(c) Until full payment, all rights in the deliverables remain ours and the Client may use them for review only.
(d) Third-party and open-source components remain under their own licences. Drafts, source and working files and unused concepts are excluded unless expressly listed.
(e) This clause replaces any right or exclusive licence the Client might otherwise have under section 15 of the Copyright Ordinance (Cap. 528).

9. Software Licences and Online Services
Software, subscriptions and hosted services (including EC-Share) are licensed, not sold, under our terms at easecity.hk/legal/terms, which form part of this agreement. Except as permitted by law, the Client must not copy, resell, sublicense, reverse engineer, decompile or circumvent licence controls.

10. Third-Party Costs
Hosting, domains, licences, stock assets, app-store accounts, API and payment-gateway fees and other third-party charges are excluded unless expressly listed, are payable by the Client, and follow the third party's terms and prices. We are not responsible for any third-party service.

11. Warranty
We will perform the services with reasonable skill and care, and for 30 days after acceptance will fix free of charge any defect that makes a deliverable fail materially to conform to the agreed scope. This excludes issues caused by others' changes, third-party products or services, misuse or the Client's environment. To the extent permitted by law, all other warranties and conditions, express or implied, are excluded; we do not warrant that deliverables will be error-free or uninterrupted or achieve any business result.

12. Limitation of Liability
To the extent permitted by law: (a) our total liability arising out of or in connection with this quotation, in contract, tort (including negligence) or otherwise, is limited to the fees actually paid by the Client under it; and (b) we are not liable for loss of profit, revenue, business, goodwill, anticipated savings or data, or any indirect, special or consequential loss. The Client must keep its own backups. Nothing limits liability for death or personal injury caused by negligence, for fraud, or any liability that cannot lawfully be limited.

13. Client Materials and Indemnity
The Client warrants that the materials it supplies (content, data, trade marks and others), and our use of them as instructed, infringe no third-party right or law, and will indemnify us against all claims, losses and costs (including legal fees) arising from them, its instructions, or its use of the deliverables in breach of these terms or the law.

14. Confidentiality and Personal Data
Each party will keep the other's confidential information confidential and use it only for this engagement (except information that is public or must be disclosed by law), and will comply with the Personal Data (Privacy) Ordinance (Cap. 486).

15. Portfolio
Unless the Client objects in writing before acceptance, we may name the Client, show its logo and display non-confidential parts of the work in our portfolio and marketing.

16. Non-Solicitation
During the engagement and for 12 months after it, the Client will not, without our written consent, directly or indirectly solicit or engage our staff or contractors who worked on it, failing which it will pay us 30% of that person's first-year annual remuneration.

17. Cancellation and Termination
The Client may cancel by written notice. The deposit is then non-refundable, and the Client must pay for all work done up to cancellation at our then-current rates (to the extent this exceeds the deposit) plus committed third-party costs. We may terminate immediately by written notice if the Client fails to pay any amount within 14 days after it is due, materially breaches these terms, or becomes insolvent. Clauses 5, 8, 12, 13, 14, 16 and 19 survive termination.

18. Force Majeure
We are not liable for delay or failure caused by events beyond our reasonable control, including natural disasters, typhoon or black rainstorm warnings, epidemics, government action, utility, internet or platform outages and cyber-attacks.

19. Governing Law and General
Hong Kong law governs this agreement; the Hong Kong courts have exclusive jurisdiction. No third party may enforce any term under the Contracts (Rights of Third Parties) Ordinance (Cap. 623). An invalid provision does not affect the rest; no delay in exercising a right is a waiver. The English version prevails over any Chinese version.`

export const DEFAULT_TERMS_ZH = `1. 有效期
本報價單有效至所列「有效期至」日期；如未列明，則為發出日期起一個月。逾期後，價格、工作範圍及檔期須經本公司書面重新確認。本公司可更正本報價單內任何打字、文書或計算錯誤。

2. 接納及完整協議
客戶以親筆或電子方式簽署、經網上確認，或支付本報價單下任何款項，即視為接納本報價單。電子簽署及電子紀錄根據《電子交易條例》（第 553 章）具法律效力。一經接納，本報價單連同本條款即構成 EaseCity Technologies Limited（「本公司」）與客戶之完整協議，並取代此前一切討論。客戶採購單或類似文件所載之條款，除經本公司書面同意外，概不適用。任何修改須以書面作出並經雙方同意。

3. 工作範圍及變更
本報價單僅包括明確列出之服務及交付項目。其他工作，包括因需求變更、新增功能或額外內容而產生之工作，均屬變更要求，將另行報價；未經書面同意前，本公司無責任開展該等工作。時間表僅屬估算，由本公司收到訂金及客戶所需全部資料之日起計。

4. 費用及付款
除本報價單「付款條款」另有說明外，總額之 50% 須於接納時繳付，作為不可退還之訂金；餘額須於本公司發出發票後 14 天內付清。價格不包括銀行手續費（由客戶承擔）及香港以外徵收之任何稅項、關稅或預扣稅。所有款項須全數支付，不得抵銷或扣減。

5. 逾期付款
逾期款項由到期日起按每月 1.5% 計息（按日累計），直至全數清還。如有任何款項逾期，本公司可於發出 7 天書面通知後暫停工作、交付、寄存、授權或任何服務之使用權，而毋須承擔任何責任，時間表亦相應順延。客戶須償付本公司追討逾期款項之合理費用，包括法律及收數費用。

6. 客戶責任
客戶須適時提供指示、意見、批核、登入權限及素材，並確保其準確及合法。因客戶或其第三方導致之延誤，時間表將相應順延，並可能產生額外費用。如客戶暫停項目超過 30 天，本公司可就截至當日已完成之工作開出發票，重新啟動或須另收費用。

7. 修改及驗收
除另有說明外，報價已包括每項交付物最多兩輪修改；額外修改按本公司當時收費另計。交付物於客戶正式上線使用時或交付後滿 7 天時（以較早者為準）即視為已獲驗收，除非客戶已於該 7 天內以書面通知交付物與協定範圍有重大不符。

8. 知識產權
(a) 本公司既有之素材、技術知識、工具、程式庫、框架、範本及軟件產品（包括 EC-Share），以及項目期間開發之任何通用元件（「本公司素材」），其一切知識產權均歸本公司所有。
(b) 在客戶付清所有應付款項之前提下，本公司將專為客戶製作並列於本報價單之最終訂製交付物之版權轉讓予客戶，並授予客戶非獨家、永久、不可轉讓之許可，僅可作為該等交付物之一部分使用其中所含之本公司素材。
(c) 全數付款前，交付物之一切權利仍歸本公司所有，客戶只可作審閱用途。
(d) 第三方及開源元件受其各自授權條款約束。除已明確列出外，草稿、原始檔及工作檔、未採用之方案均不包括在內。
(e) 本條取代客戶根據《版權條例》（第 528 章）第 15 條可能享有之任何權利或獨家特許。

9. 軟件授權及網上服務
軟件產品、訂閱及寄存服務（包括 EC-Share）屬授權使用而非出售，並受 easecity.hk/legal/terms 所載之條款約束，該等條款構成本協議之一部分。除法律許可外，客戶不得複製、轉售、再授權、反向工程、反編譯或規避授權控制。

10. 第三方費用
寄存、網域、授權、圖片素材、應用程式商店帳戶、API 及支付閘道等第三方費用，除已明確列出外均不包括在內，由客戶支付，並受該第三方之條款及價格變動約束。本公司不就第三方服務之可用性或其行為負責。

11. 保證
本公司將以合理技能及謹慎提供服務。驗收後 30 天內，如交付物因缺陷而與協定範圍有重大不符，本公司將免費修正。此保證不涵蓋因他人修改、第三方產品或服務、不當使用或客戶環境所引致之問題。在法律許可範圍內，一切其他明示或默示之保證及條件均予排除。本公司不保證交付物毫無錯誤、不會中斷或能達致任何特定業務成果。

12. 責任限制
在法律許可範圍內：(a) 本公司就本報價單所產生或與之相關之全部責任總額，不論基於合約、侵權（包括疏忽）或其他原因，以客戶根據本報價單實際已付之費用為上限；(b) 本公司不就任何利潤、收入、業務、商譽、預期節省或數據之損失，或任何間接、特殊或相應損失負責。客戶須自行備份其數據。本條款並不限制因疏忽導致死亡或人身傷害、欺詐，或任何依法不能限制之責任。

13. 客戶素材及彌償
客戶保證其提供之所有內容、數據、商標及素材，以及本公司按其指示使用該等素材，均不侵犯任何第三方權利或違反法律。如因該等素材、客戶之指示，或客戶違反本條款或法律使用交付物而引致任何申索、損失及費用（包括法律費用），客戶須向本公司作出彌償。

14. 保密及個人資料
雙方須對另一方之機密資料保密，並僅用於本次合作，惟已公開或依法須披露之資料除外。雙方處理本次合作涉及之個人資料時，須遵守《個人資料（私隱）條例》（第 486 章）。

15. 作品展示
除客戶於接納前以書面另行通知外，本公司可於作品集及宣傳資料中提及客戶名稱、展示其標誌及工作中非機密之部分。

16. 不招攬
合作期間及結束後 12 個月內，未經本公司書面同意，客戶不得直接或間接招攬或聘用曾參與本次合作之本公司員工或承辦人。如有違反，客戶須向本公司支付相等於該人士首年年薪 30% 之費用。

17. 取消及終止
客戶可以書面通知取消。取消時訂金不予退還，客戶並須按本公司當時收費支付截至取消日已完成之所有工作（以超出訂金之部分為限）及已承諾之第三方費用。如客戶於款項到期後 14 天內仍未付款、嚴重違反本條款或無力償債，本公司可即時以書面通知終止合作。第 5、8、12、13、14、16 及 19 條於終止後繼續有效。

18. 不可抗力
如因超出本公司合理控制範圍之事件，包括天災、颱風或黑色暴雨警告、疫症、政府行為、電力、互聯網或第三方平台故障及網絡攻擊，導致延誤或未能履行，本公司概不負責。

19. 管轄法律及一般條款
本協議受香港特別行政區法律管轄，香港法院具專屬司法管轄權。除雙方外，任何人均無權根據《合約（第三者權利）條例》（第 623 章）強制執行任何條款。如任何條文無效，其餘條文仍然有效。本公司未有或延遲行使任何權利，不構成放棄該權利。本條款之中英文版本如有歧異，概以英文版本為準。`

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
