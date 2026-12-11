import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  /** Swipe right from Home: the quick-add page. Not shown in the tab bar. */
  Add: undefined;
  Home: undefined;
  Circle: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Onboarding: undefined;
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Person: { id: string; openWishes?: boolean };
  Editor: { id?: string; prefill?: { name?: string } } | undefined;
  /** `screenshots`: image uris to read birthdays from straight away (share-to-bloop, paste). */
  Import: { screenshots?: string[]; mode?: 'screenshot' } | undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
