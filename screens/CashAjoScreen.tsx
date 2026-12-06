import React, { useCallback, useEffect, useState } from 'react'
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl, Alert, Modal,
  TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, StatusBar,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Icon from '../components/Icon'
import { F, ds, tnum } from '../constants/theme'
import { cashAjoAPI } from '../utils/api'
import { naira } from '../utils/ajoDue'

// Cash Àjọ — the cash an OWODE field agent collects from this customer, recorded in Owodeexpress.
// It is kept apart from the wallet (it never changes the wallet balance). Every payment is listed,
// and anything that looks wrong can be reported with "This isn't right" for 30 days.

type Payment = { id: string; reference: string; amount: number; method: string; status: 'RECORDED' | 'DISPUTED'; at: string; canDispute: boolean }
type Withdrawal = { reference: string; amount: number; commission: number; payout: number; status: string; at: string; paidAt: string | null }
export type CashAjo = {
  hasCashAjo: boolean; agentName?: string; planAmount?: number; frequency?: string
  balance?: number; totalCollected?: number; payments?: number; disputed?: number
  stampsThisCycle?: number; cyclesCompleted?: number; commissionDue?: number; withdrawable?: number
  openWithdrawal?: boolean; lastPaidAt?: string | null
  collections?: Payment[]; withdrawals?: Withdrawal[]
}

export const CYCLE = 31
const EVERY: Record<string, string> = { daily: 'daily', weekly: 'weekly', monthly: 'monthly' }
const WITHDRAWAL: Record<string, string> = { PENDING: 'Waiting', APPROVED: 'Approved', PAID: 'Paid', REJECTED: 'Declined' }
const REASONS = ["I didn't pay this", 'The amount is wrong', 'Wrong day', 'Something else']

export const when = (iso?: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString()
  const y = new Date(now); y.setDate(now.getDate() - 1)
  const h = d.getHours()
  const t = `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
  if (same(d, now)) return `Today, ${t}`
  if (same(d, y)) return `Yesterday, ${t}`
  return `${d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}, ${t}`
}

export default function CashAjoScreen({ navigation }: any) {
  const insets = useSafeAreaInsets()
  const [data, setData] = useState<CashAjo | null>(null)
  const [failed, setFailed] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [disputing, setDisputing] = useState<Payment | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await cashAjoAPI.mine()
      setData(r.data?.data || { hasCashAjo: false })
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])
  useEffect(() => { load() }, [load])
  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false) }

  const stamps = data?.stampsThisCycle || 0
  const plan = data?.planAmount || 0

  return (
    <View style={s.screen}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#ffffff" />}
        showsVerticalScrollIndicator={false}
      >
        <View style={[s.hero, { paddingTop: insets.top + 12 }]}>
          <View style={s.top}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={s.back} accessibilityLabel="Back">
              <Icon name="back" size={20} color="#ffffff" width={2} />
            </TouchableOpacity>
            <Text style={s.topTitle}>Cash Àjọ</Text>
          </View>
          {data?.hasCashAjo ? (
            <>
              <Text style={s.label}>Saved with {data.agentName || 'your agent'}, your OWODE agent</Text>
              <Text style={s.amount}>{naira(data.balance || 0)}</Text>
              <View style={s.heroRow}>
                <View style={s.heroStat}>
                  <Text style={s.heroStatLabel}>You can withdraw</Text>
                  <Text style={s.heroStatValue}>{naira(data.withdrawable || 0)}</Text>
                </View>
                <View style={s.heroDivider} />
                <View style={s.heroStat}>
                  <Text style={s.heroStatLabel}>OWODE fee so far</Text>
                  <Text style={s.heroStatValue}>{naira(data.commissionDue || 0)}</Text>
                </View>
              </View>
            </>
          ) : (
            <Text style={[s.label, { marginBottom: 8 }]}>{data ? 'Cash you save with an OWODE agent' : ' '}</Text>
          )}
        </View>

        {!data && !failed && <ActivityIndicator style={{ marginTop: 40 }} color={ds.navy} />}

        {failed && !data && (
          <View style={[s.card, s.overlap]}>
            <Text style={s.cardTitle}>Couldn’t load your Cash Àjọ</Text>
            <Text style={s.muted}>Check your internet, then pull down to try again.</Text>
          </View>
        )}

        {data && !data.hasCashAjo && (
          <View style={[s.card, s.overlap]}>
            <Text style={s.cardTitle}>No Cash Àjọ yet</Text>
            <Text style={s.muted}>
              When an OWODE agent collects cash from you, every payment shows here the moment it is recorded, with a receipt on your phone.
            </Text>
          </View>
        )}

        {data?.hasCashAjo && (
          <>
            <View style={[s.card, s.overlap]}>
              <View style={s.rowBetween}>
                <Text style={s.cardTitle}>{stamps} of {CYCLE} paid</Text>
                <Text style={s.goldPill}>{naira(plan)} {EVERY[data.frequency || ''] || data.frequency}</Text>
              </View>
              <View style={s.stamps} accessible accessibilityLabel={`${stamps} of ${CYCLE} payments this cycle`}>
                {Array.from({ length: CYCLE }, (_, i) => (
                  <View key={i} style={[s.stamp, i < stamps ? s.stampOn : null]}>
                    {i < stamps ? <Icon name="check" size={12} color="#ffffff" width={2.6} /> : <Text style={s.stampNum}>{i + 1}</Text>}
                  </View>
                ))}
              </View>
              <Text style={s.muted}>
                {data.cyclesCompleted ? `${data.cyclesCompleted} full cycle${data.cyclesCompleted === 1 ? '' : 's'} done. ` : ''}
                For every {CYCLE} payments, OWODE keeps one payment as its fee. It is only taken when you withdraw.
              </Text>
            </View>

            <View style={s.notice}>
              <Icon name="info" size={18} color={ds.navy} width={2} />
              <Text style={s.noticeText}>
                This cash is kept apart from your wallet balance. To withdraw it, ask {data.agentName || 'your agent'}.
                {data.openWithdrawal ? ' You have a withdrawal in progress.' : ''}
              </Text>
            </View>

            <View style={s.section}>
              <Text style={s.sectionTitle}>Payments</Text>
              <View style={s.listCard}>
                {(data.collections || []).length === 0 ? (
                  <View style={s.emptyRow}><Text style={s.muted}>No payments recorded yet.</Text></View>
                ) : (data.collections || []).map((p, i, all) => (
                  <View key={p.id} style={[s.payRow, i < all.length - 1 && s.rowLine]}>
                    <View style={s.payTop}>
                      <View style={[s.tile, { backgroundColor: p.status === 'DISPUTED' ? ds.goldSoft : ds.blueSoft }]}>
                        <Icon name={p.status === 'DISPUTED' ? 'alert' : 'receive'} size={18} color={p.status === 'DISPUTED' ? ds.goldInk : ds.navy} width={2} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                        <Text style={s.payTitle}>{p.method === 'bank_transfer' ? 'Bank transfer' : 'Cash'} to {data.agentName || 'your agent'}</Text>
                        <Text style={s.small} numberOfLines={1}>{when(p.at)} · {p.reference}</Text>
                      </View>
                      <Text style={s.payAmount}>{naira(p.amount)}</Text>
                    </View>
                    {p.status === 'DISPUTED' ? (
                      <Text style={s.disputed}>You reported this. OWODE is checking it.</Text>
                    ) : p.canDispute ? (
                      <TouchableOpacity onPress={() => setDisputing(p)} style={s.wrongBtn} accessibilityLabel={`Report payment ${p.reference} as not right`}>
                        <Text style={s.wrongText}>This isn’t right</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>

            {(data.withdrawals || []).length > 0 && (
              <View style={s.section}>
                <Text style={s.sectionTitle}>Withdrawals</Text>
                <View style={s.listCard}>
                  {(data.withdrawals || []).map((w, i, all) => (
                    <View key={w.reference} style={[s.payTop, s.wdRow, i < all.length - 1 && s.rowLine]}>
                      <View style={[s.tile, { backgroundColor: ds.goldSoft }]}>
                        <Icon name="send" size={18} color={ds.goldInk} width={2} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                        <Text style={s.payTitle}>{naira(w.payout)} to your bank</Text>
                        <Text style={s.small} numberOfLines={1}>
                          {when(w.paidAt || w.at)} · {w.commission ? `fee ${naira(w.commission)} · ` : ''}{w.reference}
                        </Text>
                      </View>
                      <Text style={[s.status, w.status === 'PAID' ? s.statusOk : w.status === 'REJECTED' ? s.statusBad : null]}>{WITHDRAWAL[w.status] || w.status}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      <DisputeSheet payment={disputing} agent={data?.agentName} onClose={() => setDisputing(null)} onDone={() => { setDisputing(null); load() }} />
    </View>
  )
}

// A plain white sheet: pick what's wrong, add a note if you like, report it.
function DisputeSheet({ payment, agent, onClose, onDone }: { payment: Payment | null; agent?: string; onClose: () => void; onDone: () => void }) {
  const insets = useSafeAreaInsets()
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (payment) { setReason(REASONS[0]); setNote('') } }, [payment?.id])

  const report = async () => {
    if (!payment || busy) return
    setBusy(true)
    try {
      await cashAjoAPI.dispute(payment.id, [reason, note.trim()].filter(Boolean).join(': '))
      Alert.alert('Reported', 'Thank you. OWODE will check this payment and get back to you. Your other payments are not affected.')
      onDone()
    } catch (e: any) {
      Alert.alert('Not reported', e?.response?.data?.message || 'Check your internet and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal visible={!!payment} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheetWrap}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <Text style={s.sheetTitle}>Something wrong with this payment?</Text>
          {payment && (
            <Text style={s.muted}>
              {naira(payment.amount)} recorded by {agent || 'your agent'} · {when(payment.at)} · {payment.reference}
            </Text>
          )}
          <View style={{ gap: 8, marginTop: 6 }}>
            {REASONS.map((r) => (
              <TouchableOpacity key={r} onPress={() => setReason(r)} style={[s.reason, reason === r && s.reasonOn]} accessibilityRole="radio" accessibilityState={{ checked: reason === r }}>
                <View style={[s.radio, reason === r && s.radioOn]}>{reason === r ? <View style={s.radioDot} /> : null}</View>
                <Text style={s.reasonText}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Tell us more (optional)"
            placeholderTextColor={ds.muted}
            maxLength={240}
            multiline
            style={s.input}
          />
          <TouchableOpacity onPress={report} disabled={busy} style={[s.reportBtn, busy && { opacity: 0.6 }]} activeOpacity={0.85}>
            {busy ? <ActivityIndicator color="#ffffff" /> : <Text style={s.reportText}>Report it</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={s.cancelBtn}>
            <Text style={s.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ds.bg },
  hero: { backgroundColor: ds.hero, paddingHorizontal: 20, paddingBottom: 84 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 26 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: ds.heroChip, alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: '#ffffff', fontFamily: F.x, fontSize: 17 },
  label: { color: ds.onHero, fontFamily: F.m, fontSize: 14, lineHeight: 19, marginBottom: 6 },
  amount: { color: ds.gold, fontFamily: F.x, fontSize: 40, lineHeight: 48, letterSpacing: -0.5, ...tnum },
  heroRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 16 },
  heroStat: { flex: 1, gap: 3 },
  heroStatLabel: { color: ds.onHero, fontFamily: F.r, fontSize: 12, lineHeight: 15 },
  heroStatValue: { color: '#ffffff', fontFamily: F.b, fontSize: 16, lineHeight: 20, ...tnum },
  heroDivider: { width: 1, height: 32, backgroundColor: ds.heroLine },

  card: { backgroundColor: ds.card, borderRadius: 18, borderWidth: 1, borderColor: ds.border, padding: 16, gap: 12, marginHorizontal: 16 },
  overlap: { marginTop: -60 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardTitle: { fontSize: 16, lineHeight: 20, color: ds.ink, fontFamily: F.x },
  goldPill: { fontSize: 12, lineHeight: 15, color: ds.goldInk, fontFamily: F.b, backgroundColor: ds.goldSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  muted: { fontSize: 13, lineHeight: 19, color: ds.muted, fontFamily: F.r },
  stamps: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stamp: { width: 32, height: 32, borderRadius: 8, borderWidth: 1, borderColor: ds.border, alignItems: 'center', justifyContent: 'center', backgroundColor: ds.bg },
  stampOn: { backgroundColor: ds.navy, borderColor: ds.navy },
  stampNum: { fontSize: 11, color: ds.muted, fontFamily: F.s },

  notice: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: ds.blueSoft, marginHorizontal: 16, marginTop: 14, padding: 14, borderRadius: 14 },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 19, color: ds.inkSoft, fontFamily: F.m },

  section: { marginTop: 20, marginHorizontal: 16, gap: 10 },
  sectionTitle: { fontSize: 15, lineHeight: 18, color: ds.ink, fontFamily: F.x },
  listCard: { backgroundColor: ds.card, borderRadius: 18, borderWidth: 1, borderColor: ds.border, overflow: 'hidden' },
  emptyRow: { padding: 16 },
  payRow: { paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
  payTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  wdRow: { paddingVertical: 14, paddingHorizontal: 16 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: ds.divider },
  tile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  payTitle: { fontSize: 14, lineHeight: 17, color: ds.ink, fontFamily: F.b },
  small: { fontSize: 12, lineHeight: 15, color: ds.muted, fontFamily: F.r },
  payAmount: { fontSize: 14, lineHeight: 17, color: ds.ink, fontFamily: F.x, ...tnum },
  disputed: { marginLeft: 50, fontSize: 12, lineHeight: 16, color: ds.goldInk, fontFamily: F.s },
  wrongBtn: { marginLeft: 50, alignSelf: 'flex-start', paddingVertical: 4 },
  wrongText: { fontSize: 13, lineHeight: 16, color: ds.danger, fontFamily: F.b, textDecorationLine: 'underline' },
  status: { fontSize: 12, lineHeight: 15, fontFamily: F.b, color: ds.goldInk },
  statusOk: { color: '#1f7a4d' },
  statusBad: { color: ds.danger },

  sheetWrap: { flex: 1, backgroundColor: 'rgba(20,36,74,0.45)' },
  sheet: { backgroundColor: '#ffffff', paddingHorizontal: 20, paddingTop: 22, gap: 10 },
  sheetTitle: { fontSize: 18, lineHeight: 23, color: ds.ink, fontFamily: F.x },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: ds.border, paddingVertical: 13, paddingHorizontal: 14 },
  reasonOn: { borderColor: ds.navy },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: ds.border, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: ds.navy },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: ds.navy },
  reasonText: { fontSize: 14, lineHeight: 18, color: ds.ink, fontFamily: F.s },
  input: { borderWidth: 1, borderColor: ds.border, minHeight: 70, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: ds.ink, fontFamily: F.r, textAlignVertical: 'top' },
  reportBtn: { height: 50, backgroundColor: ds.danger, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  reportText: { color: '#ffffff', fontSize: 15, fontFamily: F.x },
  cancelBtn: { height: 46, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: ds.navy, fontSize: 15, fontFamily: F.b },
})
