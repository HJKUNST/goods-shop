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

// 메일 앱 호환을 위해 표와 인라인 스타일만 씀. 그림, 웹 글꼴 없음
function build(subject: string, lines: string[], url: string, amount?: number): Mail {
  const font = "'Helvetica Neue',Helvetica,Arial,'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  const money = amount === undefined ? '' : (() => {
    const s = amount.toLocaleString('ko-KR');
    return `<tr><td style="padding:0 24px 16px;font-size:32px;line-height:1.2;font-weight:600;color:#1c1917">${esc(s.slice(0, -3))}<span style="background:#b2eb7f;padding:0 4px">${esc(s.slice(-3))}</span>원</td></tr>`;
  })();
  const body = lines.map((l, i) =>
    `<tr><td style="padding:0 24px 12px;font-size:${i === 0 ? 20 : 15}px;line-height:1.5;font-weight:${i === 0 ? 600 : 400};color:#1c1917">${esc(l)}</td></tr>${i === 0 ? money : ''}`).join('');
  return {
    subject,
    text: [...lines, '', url].join('\n'),
    html: `<!doctype html><html lang="ko"><body style="margin:0;background:#fafaf9"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fafaf9;font-family:${font}"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:32px 24px 24px;font-size:20px;font-weight:600;color:#1c1917">建明苑 2026 FALL</td></tr>${body}<tr><td style="padding:12px 24px 40px"><a href="${esc(url)}" style="display:block;background:#b2eb7f;color:#1c1917;text-align:center;text-decoration:none;font-size:16px;font-weight:500;padding:16px">주문 상태 보기</a></td></tr></table></td></tr></table></body></html>`,
  };
}

export function orderReceivedMail(o: MailOrder, c: MailConfig): Mail {
  return build(`[건명원 2026 FALL] 주문 접수 ${o.orderNo}. ${won(o.amountDue)} 입금해 주세요`, [
    `${o.customerName}님, 주문이 접수되었어요.`,
    `입금하실 금액: ${won(o.amountDue)}`,
    `주문번호: ${o.orderNo}`,
    `계좌: ${c.bank.name} ${c.bank.account} (예금주 ${c.bank.holder})`,
    `입금 기한: ${deadline(o.expiresAt)}`,
    `입금자명을 ${o.customerName}(으)로 해 주세요. 금액과 입금자명으로 입금을 확인해요.`,
    c.shipNotice,
    `문의: ${c.contact}`,
  ], o.guideUrl, o.amountDue);
}

export function paidMail(o: MailOrder, c: MailConfig): Mail {
  return build(`[건명원 2026 FALL] 입금 확인 ${o.orderNo}`, [
    `${o.customerName}님, ${won(o.amountDue)} 입금이 확인되었어요.`,
    c.shipNotice,
    `문의: ${c.contact}`,
  ], o.guideUrl);
}

// 문자는 길게 눌러 복사하기 쉽도록 금액과 계좌를 줄로 나눔
export function orderReceivedSms(o: MailOrder, c: MailConfig): string {
  return [
    `[건명원 2026 FALL] 주문 접수 ${o.orderNo}`,
    `입금액 ${won(o.amountDue)}`,
    `입금자명 ${o.customerName}`,
    `${c.bank.name} ${c.bank.account}`,
    `예금주 ${c.bank.holder}`,
    `기한 ${deadline(o.expiresAt)}`,
    o.guideUrl,
  ].join('\n');
}

export function paidSms(o: MailOrder): string {
  return `[건명원 2026 FALL] ${won(o.amountDue)} 입금이 확인되었어요. 주문번호 ${o.orderNo}\n${o.guideUrl}`;
}

export function expiredMail(o: MailOrder, c: MailConfig): Mail {
  return build(`[건명원 2026 FALL] 주문 취소 ${o.orderNo}. 입금 기한이 지났어요`, [
    `${o.customerName}님, 입금 기한이 지나 주문이 취소되었어요.`,
    `이미 입금하셨다면 알려 주세요. 문의: ${c.contact}`,
  ], o.guideUrl);
}
