import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chip } from '../components/ui';
import { colors, spacing, type } from '../theme';
import { EditorForm } from './EditorScreen';

/**
 * The page left of home (swipe right from "coming up"). The add form, right there,
 * plus shortcuts to read a screenshot or import a whole list.
 */
export function AddScreen() {
  const nav = useNavigation();
  // Bumping the key clears the form after each add.
  const [round, setRound] = useState(0);

  const header = (
    <View>
      <Text style={styles.kicker}>quick add</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} nestedScrollEnabled>
        <Chip label="from a screenshot" icon="image" onPress={() => nav.navigate('Import', { mode: 'screenshot' })} testID="add-screenshot" />
        <Chip label="import a list" icon="upload" onPress={() => nav.navigate('Import')} testID="add-import" />
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.root} testID="add-page">
      <EditorForm
        key={round}
        embedded
        header={header}
        onClose={() => nav.navigate('Tabs', { screen: 'Home' })}
        onSaved={() => {
          setRound(r => r + 1);
          nav.navigate('Tabs', { screen: 'Home' });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  kicker: { ...type.label, color: colors.muteL },
  chips: { gap: spacing.sm, marginTop: 6, paddingRight: spacing.md },
});
