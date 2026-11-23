import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Share, Alert, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import { F, ds, tnum } from '../constants/theme';
import * as Clipboard from 'expo-clipboard';
import { formatAccountNumber, hasProvisionedAccount } from '../utils/account';
import OwodeLoader from '../components/OwodeLoader'
import api from '../utils/api'

export default function AddMoneyScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const [copying, setCopying] = useState(false);

  // Only ever show a number the bank issued. Never pre-fill from the phone:
  // a phone-derived 10-digit number looks like a real account, and a customer
  // could send real money to a stranger's account at that bank.
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState(route.params?.accountName ?? '');
  const [bankName, setBankName] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  // Wema (ALATPay) account set-up: BVN -> code sent to the BVN phone -> account number.
  const [available, setAvailable] = useState(true);
  const [testMode, setTestMode] = useState(false);
  const [hasBVN, setHasBVN] = useState(false);
  const [step, setStep] = useState<'intro' | 'otp'>('intro');
  const [bvn, setBvn] = useState('');
  const [otp, setOtp] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn(n => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // Fetch this customer's Wema account number, or what they need to get one.
  const loadAccount = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadFailed(false);
      const res = await api.get('/alatpay/account');
      const d = res.data?.data;
      setAvailable(!!d?.available);
      setTestMode(d?.mode === 'test');
      setHasBVN(!!d?.hasBVN);
      if (d?.account?.accountNumber) {
        setAccountNumber(d.account.accountNumber);
        setAccountName(d.account.accountName || '');
        setBankName(d.account.bankName || 'Wema Bank');
      } else if (d?.otpPending) {
        setStep('otp');
      }
    } catch {
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const sendCode = useCallback(async () => {
    setError('');
    if (!hasBVN && (testMode ? bvn.length < 10 : bvn.length !== 11)) { setError('Enter your 11-digit BVN'); return; }
    try {
      setBusy(true);
      const res = await api.post('/alatpay/account/start', hasBVN ? {} : { bvn });
      setOtpMessage(res.data?.data?.message || 'We sent a code to the phone number on your BVN.');
      setOtp('');
      setStep('otp');
      setResendIn(60);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Could not send the code. Check your network and try again.');
    } finally {
      setBusy(false);
    }
  }, [hasBVN, bvn]);

  const verifyCode = useCallback(async () => {
    setError('');
    if (otp.length < 4) { setError('Enter the code we sent you'); return; }
    try {
      setBusy(true);
      const res = await api.post('/alatpay/account/verify', { otp });
      const d = res.data?.data;
      if (d?.accountNumber) {
        setAccountNumber(d.accountNumber);
        setAccountName(d.accountName || '');
        setBankName(d.bankName || 'Wema Bank');
      }
    } catch (e: any) {
      setError(e?.response?.data?.message || 'That code did not work. Check it and try again.');
    } finally {
      setBusy(false);
    }
  }, [otp]);

  useEffect(() => { loadAccount(); }, [loadAccount]);

  const ready = hasProvisionedAccount(accountNumber);
  const displayNumber = useMemo(() => formatAccountNumber(accountNumber), [accountNumber]);

  const handleCopy = useCallback(async () => {
    if (!ready) return;
    try {
      setCopying(true);
      await Clipboard.setStringAsync(accountNumber);
      Alert.alert('Copied', 'Account number copied');
    } catch {
      Alert.alert('Copy failed', 'Could not copy the account number. Try again.');
    } finally {
      setCopying(false);
    }
  }, [accountNumber, ready]);

  const handleShare = useCallback(async () => {
    if (!ready) return;
    try {
      await Share.share({
        message:
          'Send money to my OWODE wallet\n\n' +
          'Bank: ' + bankName + '\n' +
          'Account number: ' + accountNumber + '\n' +
          'Account name: ' + accountName,
      });
    } catch {}
  }, [accountNumber, accountName, bankName, ready]);

  // ─── OWODE Alajo Redesign "Add money" board ──────────────────────────
  const renderCard = () => {
    if (isLoading) {
      return (
        <View style={[styles.card, styles.cardCentered]}>
          <OwodeLoader color={ds.gold} size="large" />
          <Text style={styles.phText}>Loading your account details...</Text>
        </View>
      );
    }
    if (loadFailed) {
      return (
        <View style={[styles.card, styles.cardCentered]}>
          <Text style={styles.phTitle}>Could not load your account</Text>
          <Text style={styles.phText}>Check your internet connection and try again.</Text>
          <TouchableOpacity style={styles.outlineBlock} onPress={loadAccount} activeOpacity={0.8}>
            <Icon name="refresh" size={18} color="#ffffff" width={2} />
            <Text style={styles.outlineText}>Try again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (!ready && !available) {
      return (
        <View style={[styles.card, styles.cardCentered]}>
          <Text style={styles.phTitle}>Bank transfers are coming soon</Text>
          <Text style={styles.phText}>
            You'll soon get your own Wema Bank account number here. For now, pay cash to your OWODE agent.
          </Text>
        </View>
      );
    }
    if (!ready && step === 'intro') {
      return (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>GET YOUR OWN ACCOUNT NUMBER</Text>
          <Text style={styles.setupTitle}>A Wema Bank account number, just for you</Text>
          <Text style={styles.phTextLeft}>
            {hasBVN
              ? "We'll send a code to the phone number linked to your BVN to confirm it's you."
              : "Enter your BVN. We'll send a code to the phone number linked to it to confirm it's you."}
          </Text>
          {!hasBVN ? (
            <TextInput
              style={styles.input}
              value={bvn}
              onChangeText={t => { setBvn(t.replace(/\D/g, '').slice(0, 11)); setError(''); }}
              placeholder={testMode ? 'Test BVN: 2222222222' : '11-digit BVN'}
              placeholderTextColor={ds.muted}
              keyboardType="number-pad"
              maxLength={11}
              accessibilityLabel="BVN"
            />
          ) : null}
          {error ? <Text style={styles.err}>{error}</Text> : null}
          <TouchableOpacity
            style={[styles.goldBlock, busy && styles.dim]}
            onPress={sendCode}
            disabled={busy}
            activeOpacity={0.85}
          >
            {busy ? <OwodeLoader size="small" color={ds.hero} /> : <Text style={styles.goldText}>Send me a code</Text>}
          </TouchableOpacity>
          <Text style={styles.tinyNote}>Dial *565*0# on your registered line if you don't know your BVN.</Text>
        </View>
      );
    }
    if (!ready && step === 'otp') {
      return (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>ENTER THE CODE</Text>
          <Text style={styles.phTextLeft}>{otpMessage || 'We sent a code to the phone number on your BVN.'}</Text>
          <TextInput
            style={[styles.input, styles.otpInput]}
            value={otp}
            onChangeText={t => { setOtp(t.replace(/\D/g, '').slice(0, 8)); setError(''); }}
            placeholder="••••••"
            placeholderTextColor={ds.muted}
            keyboardType="number-pad"
            maxLength={8}
            autoFocus
            accessibilityLabel="Verification code"
          />
          {error ? <Text style={styles.err}>{error}</Text> : null}
          <TouchableOpacity
            style={[styles.goldBlock, busy && styles.dim]}
            onPress={verifyCode}
            disabled={busy}
            activeOpacity={0.85}
          >
            {busy ? <OwodeLoader size="small" color={ds.hero} /> : <Text style={styles.goldText}>Confirm</Text>}
          </TouchableOpacity>
          <View style={styles.rowBetween}>
            <TouchableOpacity onPress={() => { setStep('intro'); setError(''); }} activeOpacity={0.7}>
              <Text style={styles.link}>Back</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={sendCode} disabled={resendIn > 0 || busy} activeOpacity={0.7}>
              <Text style={[styles.link, (resendIn > 0 || busy) && styles.linkOff]}>
                {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardLabel}>YOUR ACCOUNT NUMBER</Text>
          <Text style={styles.onlyYou}>Only for you</Text>
        </View>
        <Text style={styles.acct} numberOfLines={1} adjustsFontSizeToFit>{displayNumber}</Text>
        <View style={styles.divider} />
        <View style={{ gap: 6 }}>
          <View style={styles.rowBetween}>
            <Text style={styles.metaKey}>Bank</Text>
            <Text style={styles.metaVal} numberOfLines={1}>{bankName}</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={styles.metaKey}>Account name</Text>
            <Text style={styles.metaVal} numberOfLines={1}>{accountName}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity style={styles.goldBtn} onPress={handleCopy} disabled={copying} activeOpacity={0.85}>
            <Icon name="copy" size={18} color={ds.hero} width={2} />
            <Text style={styles.goldText}>Copy</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.outlineBtn} onPress={handleShare} activeOpacity={0.85}>
            <Icon name="share" size={18} color="#ffffff" width={2} />
            <Text style={styles.outlineText}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 18 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} accessibilityLabel="Back" activeOpacity={0.7}>
          <Icon name="back" size={20} color={ds.ink} width={2} />
        </TouchableOpacity>
        <Text style={styles.h1} numberOfLines={1}>Add money</Text>
        {testMode ? <Text style={styles.testBadge}>TEST MODE</Text> : null}
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>
          Transfer from any Nigerian bank app to the account below. Your OWODE wallet is credited as soon as the bank confirms.
        </Text>

        {renderCard()}

        <View style={styles.other}>
          <Text style={styles.otherTitle}>Other ways to add money</Text>
          <View style={styles.otherRow}>
            <View style={styles.otherTile}>
              <Icon name="profile" size={20} color={ds.navy} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.otherName}>Pay cash to your OWODE agent</Text>
              <Text style={styles.otherSub}>You get a receipt in the app for every payment</Text>
            </View>
          </View>
        </View>

        <View style={styles.note}>
          <Icon name="shield" size={18} color={ds.muted} width={2} />
          <Text style={styles.noteText}>
            This number is created for you by Wema Bank and is linked to your BVN. Never send money to a number that isn't shown here, and never share your code with anyone.
          </Text>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ds.bg },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  header: { paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: ds.card, borderWidth: 1, borderColor: ds.border, alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 20, lineHeight: 24, color: ds.ink, fontFamily: F.x },
  content: { paddingTop: 22, paddingHorizontal: 20, paddingBottom: 40, gap: 16 },
  intro: { fontSize: 14, lineHeight: 21, color: ds.inkSoft, fontFamily: F.r },

  card: { backgroundColor: ds.hero, borderRadius: 22, padding: 22, gap: 16 },
  cardCentered: { alignItems: 'center', justifyContent: 'center', minHeight: 220 },
  cardLabel: { fontSize: 12, lineHeight: 15, color: ds.onHero, fontFamily: F.b, letterSpacing: 0.6 },
  onlyYou: { fontSize: 11, lineHeight: 13, color: ds.hero, fontFamily: F.b, backgroundColor: ds.gold, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: 'hidden' },
  acct: { fontSize: 34, lineHeight: 41, color: '#ffffff', fontFamily: F.x, letterSpacing: 2, ...tnum },
  divider: { height: 1, backgroundColor: ds.heroLine },
  metaKey: { fontSize: 14, lineHeight: 17, color: ds.onHero, fontFamily: F.r },
  metaVal: { flexShrink: 1, fontSize: 14, lineHeight: 17, color: '#ffffff', fontFamily: F.b, textAlign: 'right' },
  goldBtn: { flex: 1, height: 48, borderRadius: 14, backgroundColor: ds.gold, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  goldText: { color: ds.hero, fontSize: 15, lineHeight: 18, fontFamily: F.x },
  outlineBtn: { flex: 1, minHeight: 48, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1, borderColor: ds.heroBtn, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  outlineText: { color: '#ffffff', fontSize: 15, lineHeight: 18, fontFamily: F.b },
  phTitle: { fontSize: 16, lineHeight: 20, color: '#ffffff', fontFamily: F.x, textAlign: 'center' },
  phText: { fontSize: 13, lineHeight: 20, color: ds.onHero, fontFamily: F.r, textAlign: 'center' },

  other: { backgroundColor: ds.card, borderWidth: 1, borderColor: ds.border, borderRadius: 18, padding: 16, gap: 14 },
  otherTitle: { fontSize: 14, lineHeight: 17, color: ds.ink, fontFamily: F.x },
  otherRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  otherTile: { width: 40, height: 40, borderRadius: 12, backgroundColor: ds.blueSoft, alignItems: 'center', justifyContent: 'center' },
  otherName: { fontSize: 14, lineHeight: 17, color: ds.ink, fontFamily: F.b },
  otherSub: { fontSize: 12, lineHeight: 15, color: ds.muted, fontFamily: F.r },

  setupTitle: { fontSize: 20, lineHeight: 25, color: '#ffffff', fontFamily: F.x },
  phTextLeft: { fontSize: 13, lineHeight: 20, color: ds.onHero, fontFamily: F.r },
  input: { height: 52, borderRadius: 14, backgroundColor: '#ffffff', paddingHorizontal: 16, fontSize: 18, lineHeight: 22, color: ds.ink, fontFamily: F.b, letterSpacing: 1.5, ...tnum },
  otpInput: { textAlign: 'center', fontSize: 24, letterSpacing: 8 },
  err: { fontSize: 13, lineHeight: 18, color: '#ffb4b4', fontFamily: F.s },
  tinyNote: { fontSize: 12, lineHeight: 17, color: ds.onHero, fontFamily: F.r },
  link: { fontSize: 14, lineHeight: 18, color: ds.gold, fontFamily: F.b, paddingVertical: 6 },
  linkOff: { color: ds.onHero, opacity: 0.6 },
  goldBlock: { alignSelf: 'stretch', height: 50, borderRadius: 14, backgroundColor: ds.gold, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  outlineBlock: { minHeight: 48, paddingHorizontal: 22, borderRadius: 14, borderWidth: 1, borderColor: ds.heroBtn, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dim: { opacity: 0.6 },
  testBadge: { marginLeft: 'auto', fontSize: 11, lineHeight: 13, color: ds.goldInk, fontFamily: F.x, backgroundColor: ds.goldSoft, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, overflow: 'hidden', letterSpacing: 0.6 },

  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingHorizontal: 4 },
  noteText: { flex: 1, fontSize: 12, lineHeight: 18, color: ds.muted, fontFamily: F.r },
});
