import 'server-only';
import { createHash } from 'node:crypto';
import { parseDepositSms } from './deposit';
import { ORDER_MAIL_COLUMNS, sendPaid } from './mail';
import { supabaseAdmin } from './supabase-admin';

export type IngestResult = { result: string; depositId: string | null };

// 휴대폰 웹훅과 관리자 문자 입력이 함께 씀
export async function ingestDepositText(raw: string): Promise<IngestResult> {
  const parsed = parseDepositSms(raw, new Date(), process.env.BANK_SMS_FORMAT || 'generic');
  if (parsed.kind === 'ignore') return { result: 'ignored', depositId: null };

  const sourceHash = createHash('sha256').update(raw).digest('hex');
  const fields = parsed.kind === 'deposit'
    ? { amount: parsed.amount, depositor_name: parsed.name, name_normalized: parsed.nameNormalized, received_at: parsed.receivedAt ?? new Date().toISOString() }
    : {};

  const { error: insertError } = await supabaseAdmin
    .from('deposits')
    .upsert({ source_hash: sourceHash, raw_text: raw, ...fields }, { onConflict: 'source_hash', ignoreDuplicates: true });
  if (insertError) throw insertError;

  const { data: row, error: selectError } = await supabaseAdmin
    .from('deposits')
    .select('id, match_result, processed_at')
    .eq('source_hash', sourceHash)
    .single();
  if (selectError) throw selectError;

  // 같은 문자가 다시 왔을 때 메일을 또 보내지 않음. 이전 처리가 중간에 실패했다면 여기서 이어서 처리함
  if (row.processed_at) return { result: row.match_result, depositId: row.id };

  const { data: result, error: matchError } = await supabaseAdmin.rpc('match_deposit', { p_deposit_id: row.id });
  if (matchError) throw matchError;

  if (result === 'exact' || result === 'amount_only') {
    const { data: dep } = await supabaseAdmin.from('deposits').select('matched_order_id').eq('id', row.id).single();
    const { data: order } = await supabaseAdmin.from('orders').select(ORDER_MAIL_COLUMNS).eq('id', dep?.matched_order_id).single();
    if (order) await sendPaid(order);
  }
  return { result: result as string, depositId: row.id };
}
