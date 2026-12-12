import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockParams: any = {};
let mockAdsEnabled = true;

jest.mock('../src/config', () => ({
  get ADS_ENABLED() {
    return mockAdsEnabled;
  },
  AD_FREE_DAYS: 7,
}));

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack, reset: jest.fn() }),
    useRoute: () => ({ params: mockParams }),
    useFocusEffect: (cb: () => void) => React.useEffect(cb, []),
    useIsFocused: () => true,
  };
});

import { adFreeOver, useAdsStore } from '../src/services/adGate';
import { EditorScreen } from '../src/screens/EditorScreen';
import { CircleScreen } from '../src/screens/CircleScreen';
import { HomeScreen } from '../src/screens/HomeScreen';
import { PersonScreen } from '../src/screens/PersonScreen';
import { Grain } from '../src/components/Grain';
import { SettingsScreen } from '../src/screens/SettingsScreen';
import { AddScreen } from '../src/screens/AddScreen';
import { cleanHandle } from '../src/screens/EditorScreen';
import { TabBar } from '../src/navigation/TabBar';
import { DEFAULT_SETTINGS, useStore } from '../src/store';

const base = { kind: 'birthday' as const, relation: 'friend' as const, source: 'manual' as const };

function daysFromNow(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return { month: d.getMonth() + 1, day: d.getDate() };
}

beforeEach(() => {
  useAdsStore.setState({ live: true }); // past the ad-free week
  jest.clearAllMocks();
  mockParams = {};
  mockAdsEnabled = true;
  useStore.setState({ events: [], settings: { ...DEFAULT_SETTINGS, onboarded: true }, hydrated: true });
});

describe('HomeScreen', () => {
  test('empty state offers import and add', async () => {
    await render(<HomeScreen />);
    expect(screen.getByTestId('home-empty')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('empty-import'));
    expect(mockNavigate).toHaveBeenCalledWith('Import');
    await fireEvent.press(screen.getByTestId('empty-add'));
    expect(mockNavigate).toHaveBeenCalledWith('Editor');
  });

  test('hero shows the soonest person and groups the rest', async () => {
    useStore.getState().addEvent({ ...base, name: 'Later Larry', ...daysFromNow(100) });
    useStore.getState().addEvent({ ...base, name: 'Soon Sana', ...daysFromNow(2) });
    useStore.getState().addEvent({ ...base, name: 'Today Tia', ...daysFromNow(0) });
    await render(<HomeScreen />);
    expect(screen.getByTestId('hero-card')).toBeTruthy();
    expect(screen.getByText(/Today Tia's birthday/)).toBeTruthy();
    expect(screen.getByText('this week')).toBeTruthy();
    expect(screen.getByText('later')).toBeTruthy();
    expect(screen.getByTestId('event-row-Soon Sana')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('hero-wish'));
    expect(mockNavigate).toHaveBeenCalledWith('Person', expect.objectContaining({ openWishes: true }));
  });

  test('shows the inline ad slot once there are people', async () => {
    useStore.getState().addEvent({ ...base, name: 'Aman', ...daysFromNow(3) });
    await render(<HomeScreen />);
    expect(screen.getByTestId('ad-inline')).toBeTruthy();
  });

  test('ad-free build shows no ad slot', async () => {
    mockAdsEnabled = false;
    useStore.getState().addEvent({ ...base, name: 'Aman', ...daysFromNow(3) });
    await render(<HomeScreen />);
    expect(screen.queryByTestId('ad-inline')).toBeNull();
  });
});

describe('EditorScreen', () => {
  test('refuses an empty name', async () => {
    await render(<EditorScreen />);
    await fireEvent.press(screen.getByTestId('editor-save'));
    expect(screen.getByTestId('editor-error').props.children).toBe('add a name first');
    expect(useStore.getState().events).toHaveLength(0);
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  test('custom occasion needs a title', async () => {
    await render(<EditorScreen />);
    await fireEvent.changeText(screen.getByTestId('editor-name'), 'Aman');
    await fireEvent.press(screen.getByTestId('kind-custom'));
    await fireEvent.press(screen.getByTestId('editor-save'));
    expect(screen.getByTestId('editor-error').props.children).toMatch(/name the occasion/);
    await fireEvent.changeText(screen.getByTestId('editor-title'), 'Graduation');
    await fireEvent.press(screen.getByTestId('editor-save'));
    expect(useStore.getState().events[0]).toMatchObject({ name: 'Aman', kind: 'custom', title: 'Graduation' });
  });

  test('saves a person with relation and phone, then closes', async () => {
    await render(<EditorScreen />);
    await fireEvent.changeText(screen.getByTestId('editor-name'), '  Riya Sharma ');
    await fireEvent.press(screen.getByTestId('rel-family'));
    await fireEvent.changeText(screen.getByTestId('editor-phone'), '+91 98765 43210');
    await fireEvent.press(screen.getByTestId('editor-save'));
    expect(useStore.getState().events[0]).toMatchObject({
      name: 'Riya Sharma',
      relation: 'family',
      phone: '+91 98765 43210',
      source: 'manual',
    });
    expect(mockGoBack).toHaveBeenCalled();
  });

  test('editing updates in place instead of duplicating', async () => {
    const e = useStore.getState().addEvent({ ...base, name: 'Aman', month: 10, day: 12 });
    mockParams = { id: e.id };
    await render(<EditorScreen />);
    expect(screen.getByTestId('editor-name').props.value).toBe('Aman');
    await fireEvent.changeText(screen.getByTestId('editor-name'), 'Aman Gupta');
    await fireEvent.press(screen.getByTestId('editor-save'));
    const list = useStore.getState().events;
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Aman Gupta');
  });
});

describe('CircleScreen', () => {
  beforeEach(() => {
    const { addEvent } = useStore.getState();
    addEvent({ ...base, name: 'Aman', relation: 'friend', ...daysFromNow(3) });
    addEvent({ ...base, name: 'Riya', relation: 'family', ...daysFromNow(200) });
    addEvent({ ...base, name: 'Karan', relation: 'work', ...daysFromNow(10) });
  });

  test('search narrows the list', async () => {
    await render(<CircleScreen />);
    expect(screen.getAllByTestId(/event-row-/)).toHaveLength(3);
    await fireEvent.changeText(screen.getByTestId('circle-search'), 'riy');
    expect(screen.getAllByTestId(/event-row-/)).toHaveLength(1);
    await fireEvent.changeText(screen.getByTestId('circle-search'), 'zzz');
    expect(screen.getByTestId('circle-empty')).toBeTruthy();
  });

  test('filter sheet: pick relation, apply, clear', async () => {
    await render(<CircleScreen />);
    await fireEvent.press(screen.getByTestId('circle-filter'));
    await waitFor(() => expect(screen.getByTestId('filter-sheet')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('filter-rel-family'));
    expect(screen.getByTestId('filter-selected')).toBeTruthy(); // "Selected" chips row appears
    await fireEvent.press(screen.getByTestId('filter-apply'));
    await waitFor(() => expect(screen.getAllByTestId(/event-row-/)).toHaveLength(1));
    expect(screen.getByTestId('event-row-Riya')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('circle-filter'));
    await waitFor(() => expect(screen.getByTestId('filter-clear')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('filter-clear'));
    await fireEvent.press(screen.getByTestId('filter-apply'));
    await waitFor(() => expect(screen.getAllByTestId(/event-row-/)).toHaveLength(3));
  });

  test('time window slider filters by days', async () => {
    await render(<CircleScreen />);
    await fireEvent.press(screen.getByTestId('circle-filter'));
    await waitFor(() => expect(screen.getByTestId('filter-within-step-1')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('filter-within-step-1')); // 30d
    await fireEvent.press(screen.getByTestId('filter-apply'));
    await waitFor(() => expect(screen.getAllByTestId(/event-row-/)).toHaveLength(2));
  });
});

describe('PersonScreen', () => {
  const setup = () => {
    const e = useStore.getState().addEvent({ ...base, name: 'Aman Gupta', phone: '+91 98765 43210', year: 1998, ...daysFromNow(1) });
    mockParams = { id: e.id };
    return e;
  };

  test('shows default reminders, then a per-person override and reset', async () => {
    const e = setup();
    await render(<PersonScreen />);
    expect(screen.getByText('your defaults')).toBeTruthy();
    expect(screen.getByText(/12:00 am sharp/)).toBeTruthy();
    expect(screen.getByText(/11:55 pm, the night before/)).toBeTruthy();

    await act(async () => useStore.getState().updateEvent(e.id, { reminders: [{ id: 'c', daysBefore: 2, hour: 8, minute: 0 }] }));
    expect(screen.getByText('custom')).toBeTruthy();
    expect(screen.getByText('8:00 am, 2 days before')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('rule-reset'));
    expect(useStore.getState().events[0].reminders).toBeUndefined();
  });

  test('wishes: free ones visible, premium locked until unlocked', async () => {
    setup();
    await render(<PersonScreen />);
    expect(screen.getAllByTestId('wish').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('wish-locked').length).toBeGreaterThan(0);
    expect(screen.getAllByTestId('unlock-wishes').length).toBeGreaterThan(0);
    await act(async () => useStore.getState().updateSettings({ premiumWishesUntil: Date.now() + 1000 * 60 }));
    expect(screen.queryAllByTestId('wish-locked')).toHaveLength(0);
  });

  test('ad-free build opens every wish without a video', async () => {
    mockAdsEnabled = false;
    setup();
    await render(<PersonScreen />);
    expect(screen.queryAllByTestId('wish-locked')).toHaveLength(0);
    expect(screen.queryAllByTestId('unlock-wishes')).toHaveLength(0);
  });

  test('tone chips change the wishes', async () => {
    setup();
    await render(<PersonScreen />);
    const before = screen.getAllByTestId('wish-text')[0].props.children;
    await fireEvent.press(screen.getByTestId('tone-short'));
    expect(screen.getAllByTestId('wish-text')[0].props.children).not.toBe(before);
  });

  test('remove goes through a confirmation sheet', async () => {
    setup();
    await render(<PersonScreen />);
    await fireEvent.press(screen.getByTestId('person-remove'));
    await waitFor(() => expect(screen.getByTestId('confirm-sheet')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('confirm-no'));
    expect(useStore.getState().events).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('person-remove'));
    await waitFor(() => expect(screen.getByTestId('confirm-yes')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('confirm-yes'));
    expect(useStore.getState().events).toHaveLength(0);
    expect(mockGoBack).toHaveBeenCalled();
  });

  test('a removed person renders a safe fallback instead of crashing', async () => {
    mockParams = { id: 'does-not-exist' };
    await render(<PersonScreen />);
    expect(screen.getByText('this person was removed.')).toBeTruthy();
  });
});

describe('Grain', () => {
  test('one film grain layer sits over the app', async () => {
    await render(<Grain />);
    expect(screen.getByTestId('grain')).toBeTruthy();
  });
});

describe('new in 1.3', () => {
  const person = () => useStore.getState().addEvent({ ...base, name: 'Mili', phone: '+91 98765 43210', instagram: 'mili.s', ...daysFromNow(5) });

  test('editor saves an instagram handle from a pasted profile link', async () => {
    await render(<EditorScreen />);
    await fireEvent.changeText(screen.getByTestId('editor-name'), 'Riya');
    await fireEvent.changeText(screen.getByTestId('editor-instagram'), 'https://www.instagram.com/riya_k/');
    await fireEvent.press(screen.getByTestId('editor-save'));
    expect(useStore.getState().events[0].instagram).toBe('riya_k');
    expect(cleanHandle('@@aman.g ')).toBe('aman.g');
  });

  test('add page (swipe right from home) adds and goes home', async () => {
    await render(<AddScreen />);
    expect(screen.getByTestId('add-page')).toBeTruthy();
    expect(screen.queryByTestId('editor-close')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('editor-name'), 'Dev');
    await fireEvent.press(screen.getByTestId('editor-save'));
    expect(useStore.getState().events.map(e => e.name)).toEqual(['Dev']);
    expect(mockNavigate).toHaveBeenCalledWith('Tabs', { screen: 'Home' });
    await fireEvent.press(screen.getByTestId('add-screenshot'));
    expect(mockNavigate).toHaveBeenCalledWith('Import', { mode: 'screenshot' });
  });

  test('circle and settings both have the add button', async () => {
    await render(<CircleScreen />);
    await fireEvent.press(screen.getByTestId('circle-add'));
    expect(mockNavigate).toHaveBeenCalledWith('Editor');
    mockNavigate.mockClear();
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-add'));
    expect(mockNavigate).toHaveBeenCalledWith('Editor');
  });

  test('settings: pick the reminder sound', async () => {
    await render(<SettingsScreen />);
    expect(useStore.getState().settings.sound).toBe('default');
    await fireEvent.press(screen.getByTestId('sound-bloop_chime'));
    expect(useStore.getState().settings.sound).toBe('bloop_chime');
  });

  test('wish buttons: copy, whatsapp, and the send sheet with every channel', async () => {
    mockParams = { id: person().id };
    await render(<PersonScreen />);
    expect(screen.getByTestId('person-instagram')).toBeTruthy();
    await fireEvent.press(screen.getAllByTestId('wish-send')[0]);
    await waitFor(() => expect(screen.getByTestId('send-sheet')).toBeTruthy());
    expect(screen.getByTestId('wish-card')).toBeTruthy();
    for (const id of ['wa-chat', 'wa-status', 'ig-story', 'ig-dm', 'sms', 'more']) {
      expect(screen.getByTestId(`send-${id}`)).toBeTruthy();
    }
  });

  test('contact cards: email in the editor, share one person, export everyone', async () => {
    const { Share } = require('react-native');
    const spy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as any);
    await render(<EditorScreen />);
    await fireEvent.changeText(screen.getByTestId('editor-name'), 'Neha');
    await fireEvent.changeText(screen.getByTestId('editor-email'), ' neha@example.com ');
    await fireEvent.press(screen.getByTestId('editor-save'));
    const neha = useStore.getState().events[0];
    expect(neha.email).toBe('neha@example.com');

    mockParams = { id: neha.id };
    await render(<PersonScreen />);
    await fireEvent.press(screen.getByTestId('person-share-card'));
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    expect((spy.mock.calls[0][0] as { message: string }).message).toContain('EMAIL;TYPE=INTERNET:neha@example.com');

    person();
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('export-all'));
    await waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    const all = (spy.mock.calls[1][0] as { message: string }).message;
    expect(all.match(/BEGIN:VCARD/g)).toHaveLength(2);
    expect(all).toContain('instagram.com/mili.s');
    spy.mockRestore();
  });

  test('tab bar shows three tabs and hides the add page', async () => {
    const navigation = { emit: jest.fn(() => ({ defaultPrevented: false })), navigate: jest.fn() };
    const state = { index: 1, routes: ['Add', 'Home', 'Circle', 'Settings'].map(name => ({ key: name, name })) };
    await render(<TabBar state={state as any} navigation={navigation as any} />);
    expect(screen.queryByTestId('tab-Add')).toBeNull();
    await fireEvent.press(screen.getByTestId('tab-Circle'));
    expect(navigation.navigate).toHaveBeenCalledWith('Circle');
  });
});

describe('first week is ad-free', () => {
  const day = 24 * 3600 * 1000;

  test('ads switch on exactly seven days after install', () => {
    expect(adFreeOver(0, 7 * day - 1)).toBe(false);
    expect(adFreeOver(0, 7 * day)).toBe(true);
  });

  test('during the week there is no list ad', async () => {
    useAdsStore.setState({ live: false });
    const { InlineAdCard } = require('../src/components/AdSlots');
    await render(<InlineAdCard />);
    expect(screen.queryByTestId('ad-inline')).toBeNull();
  });
});
