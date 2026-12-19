import React from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer, type NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SignInScreen } from '../screens/signin';
import { SignUpScreen } from '../screens/signup/user';
import { EmailConfirmationScreen } from '../screens/signup/email-confirmation';
import { UserProfileScreen } from '../screens/signup/user-profile';
import { ReviewScreen } from '../screens/signup/review';
import { AccountTypeScreen } from '../screens/signup/account-type';
import { CompanyRegistrationScreen } from '../screens/signup/company-registration';
import { SignupCompletionGate } from './SignupCompletionGate';
import type { SignedInStackParamList } from './SignedInNavigator';
import { useAppTheme } from '../contexts';

export type RootStackParamList = {
  SignIn: undefined;
  SignUp: undefined;
  EmailConfirmation: undefined;
  AccountType: undefined;
  UserProfile: undefined;
  CompanyRegistration: undefined;
  Review: undefined;
  MainApp: NavigatorScreenParams<SignedInStackParamList> | undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export const AppNavigator = () => {
  const theme = useAppTheme();
  const base = theme.mode === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <NavigationContainer
      theme={{
        ...base,
        dark: theme.mode === 'dark',
        colors: {
          ...base.colors,
          background: theme.colors.surface.base,
          card: theme.colors.surface.base,
          text: theme.colors.text.primary,
          border: theme.colors.border.default,
          primary: theme.colors.brand.light,
        },
      }}
    >
      <Stack.Navigator
        initialRouteName="SignIn"
        screenOptions={{
          statusBarStyle: theme.mode === 'dark' ? 'light' : 'dark',
          headerStyle: {
            backgroundColor: theme.colors.surface.base,
          },
          headerTintColor: theme.colors.text.primary,
          headerTitleStyle: {
            fontFamily: theme.fontFamily.display,
          },
          contentStyle: {
            backgroundColor: theme.colors.surface.base,
          },
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
        }}
      >
        <Stack.Group screenOptions={{ headerShown: false }}>
          <Stack.Screen name="SignIn" component={SignInScreen} options={{ animation: 'slide_from_left' }} />
          <Stack.Screen name="SignUp" component={SignUpScreen} />
          <Stack.Screen name="EmailConfirmation" component={EmailConfirmationScreen} />
          <Stack.Screen name="AccountType" component={AccountTypeScreen} />
          <Stack.Screen name="UserProfile" component={UserProfileScreen} />
          <Stack.Screen name="CompanyRegistration" component={CompanyRegistrationScreen} />
          <Stack.Screen name="Review" component={ReviewScreen} />
          <Stack.Screen name="MainApp" component={SignupCompletionGate} options={{ gestureEnabled: false }} />
        </Stack.Group>
      </Stack.Navigator>
    </NavigationContainer>
  );
};
