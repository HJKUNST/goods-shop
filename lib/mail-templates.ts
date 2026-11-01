export type MailOrder = {
  orderNo: string;
  customerName: string;
  amountDue: number;
  expiresAt: string;
  guideUrl: string;
};
export type MailConfig = {
  bank: { name: string; account: string; holder: string };
  shipNotice: string;
  contact: string;
};
export type Mail = { subject: string; text: string; html: string };

const esc = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
const deadline = (iso: string) =>
  new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

function build(subject: string, lines: string[], url: string): Mail {
  return {
    subject,
    text: [...lines, '', url].join('\n'),
    html: `${lines.map((l) => `<p>${esc(l)}</p>`).join('')}<p><a href="${esc(url)}">주문 상태 보기</a></p>`,
  };
}

export function orderReceivedMail(o: MailOrder, c: MailConfig): Mail {
  return build(`[건명원 2026 FALL] 주문 접수 ${o.orderNo}. ${won(o.amountDue)} 입금해 주세요`, [
    `${o.customerName}님, 주문이 접수되었어요.`,
    `입금하실 금액: ${won(o.amountDue)} (끝자리까지 정확히 입금해 주세요)`,
    `계좌: ${c.bank.name} ${c.bank.account} (예금주 ${c.bank.holder})`,
    `입금 기한: ${deadline(o.expiresAt)}`,
    `입금자명을 주문자 이름과 같게 하면 가장 빠르게 확인돼요.`,
    c.shipNotice,
    `문의: ${c.contact}`,
  ], o.guideUrl);
}

export function paidMail(o: MailOrder, c: MailConfig): Mail {
  return build(`[건명원 2026 FALL] 입금 확인 ${o.orderNo}`, [
    `${o.customerName}님, ${won(o.amountDue)} 입금이 확인되었어요.`,
    c.shipNotice,
    `문의: ${c.contact}`,
  ], o.guideUrl);
}

export function expiredMail(o: MailOrder, c: MailConfig): Mail {
  return build(`[건명원 2026 FALL] 주문 취소 ${o.orderNo}. 입금 기한이 지났어요`, [
    `${o.customerName}님, 입금 기한이 지나 주문이 취소되었어요.`,
    `이미 입금하셨다면 알려 주세요. 문의: ${c.contact}`,
  ], o.guideUrl);
}
