'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ingestDepositText } from '@/lib/ingest';
import { ORDER_MAIL_COLUMNS, sendPaid } from '@/lib/mail';
import { supabaseAdmin } from '@/lib/supabase-admin';

// /admin으로의 POST이므로 proxy.ts의 Basic Auth를 거침. 서버 액션은 Next가 Origin도 검사함

function done(message: string): never {
  revalidatePath('/admin');
  redirect(`/admin?m=${encodeURIComponent(message)}`);
}

const LINK_ERRORS: Record<string, string> = {
  GS002: '이 입금은 이미 다른 주문에 연결되어 있어요.',
  GS003: '이 주문은 입금을 연결할 수 없는 상태예요.',
  GS004: '금액이 달라요. 맞게 확인했다면 금액 불일치 허용을 체크하세요.',
};

export async function linkDeposit(form: FormData) {
  const orderNo = String(form.get('orderNo') ?? '').trim();
  const { data: order } = await supabaseAdmin.from('orders').select(`id, ${ORDER_MAIL_COLUMNS}`).eq('order_no', orderNo).maybeSingle();
  if (!order) done(`주문번호 ${orderNo}를 찾을 수 없어요.`);

  const { error } = await supabaseAdmin.rpc('link_deposit', {
    p_order_id: order.id,
    p_deposit_id: String(form.get('depositId')),
    p_force: form.get('force') === 'on',
  });
  // 입금 안내 화면이 확인 메일을 보냈다고 안내하므로 수동 연결도 자동 확정과 같이 알림
  if (!error) await sendPaid(order);
  done(error ? (LINK_ERRORS[error.code] ?? `실패: ${error.message}`) : `${orderNo} 입금을 연결해 확정했어요.`);
}

// 상태 전이는 DB 트리거가 거부함
async function setStatus(id: string, status: 'cancelled' | 'refunded', note: string, label: string) {
  const { error } = await supabaseAdmin.from('orders').update({ status, admin_note: note }).eq('id', id);
  done(error ? `실패: ${error.message}` : label);
}

export async function cancelOrder(form: FormData) {
  await setStatus(String(form.get('id')), 'cancelled', String(form.get('note') ?? ''), '주문을 취소했어요.');
}

export async function refundOrder(form: FormData) {
  const note = String(form.get('note') ?? '').trim();
  if (!note) done('환불 기록을 적어 주세요. 환불일, 계좌, 금액을 남깁니다.');
  await setStatus(String(form.get('id')), 'refunded', note, '환불로 기록했어요.');
}

export async function addDepositText(form: FormData) {
  const raw = String(form.get('raw') ?? '').trim();
  if (!raw) done('문자 내용을 붙여 넣어 주세요.');
  const { result } = await ingestDepositText(raw);
  done(`처리 결과: ${result}`);
}
