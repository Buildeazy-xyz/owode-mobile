import React from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useAuth } from '../context/AuthContext'
import LoginScreen from '../screens/LoginScreen'
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen'
import NotificationsScreen from '../screens/NotificationsScreen'
import RegisterScreen from '../screens/RegisterScreen'
import DashboardScreen from '../screens/DashboardScreen'
import AddMoneyScreen from '../screens/AddMoneyScreen'
import WalletScreen from '../screens/WalletScreen'
import AjoScreen from '../screens/AjoScreen'
import CreateAjoScreen from '../screens/CreateAjoScreen'
import ManageAjoScreen from '../screens/ManageAjoScreen'
import PayoutOrderScreen from '../screens/PayoutOrderScreen'
import ProfileScreen from '../screens/ProfileScreen'
import SettingsScreen from '../screens/SettingsScreen'
import HelpSupportScreen from '../screens/HelpSupportScreen'
import TransferScreen from '../screens/TransferScreen'
import ReceiptScreen from '../screens/ReceiptScreen'
import SetAppPinScreen from '../screens/SetAppPinScreen'
import SetTransactionPinScreen from '../screens/SetTransactionPinScreen'
import TrustScoreScreen from '../screens/TrustScoreScreen'
import GroupHistoryScreen from '../screens/GroupHistoryScreen'
import BiometricSetupScreen from '../screens/BiometricSetupScreen'
import FaceVerificationScreen from '../screens/FaceVerificationScreen'
import SavingsScreen from '../screens/SavingsScreen'
import ReferralScreen from '../screens/ReferralScreen'
import KYCVerificationScreen from '../screens/KYCVerificationScreen'
import AskEeraScreen from '../screens/AskEeraScreen'
import CashAjoScreen from '../screens/CashAjoScreen'

const Stack = createNativeStackNavigator()

export default function AppNavigator() {
  const { user, isLoading } = useAuth()
  if (isLoading) return null

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
       {user ? (
  <>
    <Stack.Screen name="Dashboard" component={DashboardScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ headerShown: false }} />
        <Stack.Screen name="AddMoney" component={AddMoneyScreen} options={{ headerShown: false }} />
    <Stack.Screen name="Wallet" component={WalletScreen} />
    <Stack.Screen name="Ajo" component={AjoScreen} />
    <Stack.Screen name="CreateAjo" component={CreateAjoScreen} options={{ headerShown: false }} />
    <Stack.Screen name="ManageAjo" component={ManageAjoScreen} options={{ headerShown: false }} />
    <Stack.Screen name="PayoutOrder" component={PayoutOrderScreen} options={{ headerShown: false }} />
    <Stack.Screen name="TrustScore" component={TrustScoreScreen} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="Settings" component={SettingsScreen} />
    <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
    <Stack.Screen name="Transfer" component={TransferScreen} />
    <Stack.Screen name="Receipt" component={ReceiptScreen} />
    <Stack.Screen name="SetAppPin" component={SetAppPinScreen} />
    <Stack.Screen name="SetTransactionPin" component={SetTransactionPinScreen} />
    <Stack.Screen name="BiometricSetup" component={BiometricSetupScreen} />
    <Stack.Screen name="FaceVerification" component={FaceVerificationScreen} />
    <Stack.Screen name="GroupHistory" component={GroupHistoryScreen} />
    <Stack.Screen name="Savings" component={SavingsScreen} />
            <Stack.Screen name="Referral" component={ReferralScreen} />
            <Stack.Screen name="KYCVerification" component={KYCVerificationScreen} />
            <Stack.Screen name="AskEera" component={AskEeraScreen} />
            <Stack.Screen name="CashAjo" component={CashAjoScreen} />
  </>
) : (
  <>
    <Stack.Screen name="Login" component={LoginScreen} />
    <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ headerShown: false }} />
    <Stack.Screen name="Register" component={RegisterScreen} />
    <Stack.Screen name="SetAppPin" component={SetAppPinScreen} />
    <Stack.Screen name="SetTransactionPin" component={SetTransactionPinScreen} />
  </>
)}
      </Stack.Navigator>
    </NavigationContainer>
  )
}