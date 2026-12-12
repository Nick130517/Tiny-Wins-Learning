import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { FREE_PROFILE_LIMIT, useApp } from '../app/AppContext';
import { BackArrow, Body, Button, Card, H1, H2, IconButton, Screen, tapFeedback } from '../components/ui';
import { ConfirmModal } from '../components/Modal';
import { uk } from '../content/packs/uk';
import { buildReport } from '../coach/coach';
import { store } from '../data/store';
import type { Records } from '../coach/coach';
import type { SessionLog } from '../data/types';
import { alienPalette, colors, fonts } from '../theme';
import { checkNow, runningLabel, updateDetails, updatesEnabled, type CheckResult } from '../app/updates';
import { downloadOfflineModel, listeningSupported, micGranted, offlineModelState, requestMic } from '../audio/listen';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Grown-ups area: progress report, settings, children and privacy. */
export default function ParentScreen() {
  const app = useApp();
  const { back, profiles, settings, updateSettings, profileLimit } = app;
  const [childId, setChildId] = useState<number | null>(app.profile?.id ?? profiles[0]?.id ?? null);
  const [records, setRecords] = useState<Records>({});
  const [sessions, setSessions] = useState<SessionLog[]>([]);
  const [confirm, setConfirm] = useState<null | { kind: 'reset' | 'delete'; id: number; name: string }>(null);
  const [renaming, setRenaming] = useState<{ id: number; name: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [planetId, setPlanetId] = useState(1);

  useEffect(() => {
    if (childId == null) return;
    store.loadRecords(childId).then(setRecords);
    store.listSessions(childId).then(setSessions);
  }, [childId, refresh]);

  const report = useMemo(() => buildReport(uk, planetId, records), [records, planetId]);
  const reportPlanet = uk.planets.find((p) => p.id === planetId)!;
  const week = sessions.filter((s) => s.startedAt > Date.now() - WEEK);
  const minutes = Math.round(week.reduce((a, s) => a + (s.endedAt - s.startedAt), 0) / 60000);
  const child = profiles.find((p) => p.id === childId);

  return (
    <Screen>
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <IconButton label="Back" onPress={back}>
          <BackArrow />
        </IconButton>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <H1>Grown-ups</H1>

        {profiles.length > 1 ? (
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            {profiles.map((p) => (
              <Pressable
                key={p.id}
                onPress={() => {
                  tapFeedback();
                  setChildId(p.id);
                }}
                style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 3, borderColor: colors.ink, backgroundColor: p.id === childId ? p.colour : colors.white }}
              >
                <Text style={{ fontFamily: fonts.heading, fontSize: 17, color: colors.ink }}>{p.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {child ? (
          <Card style={{ marginRight: 6 }}>
            <H2>{child.name}'s progress: Zib's Sound Ship</H2>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              {uk.planets
                .filter((p) => p.free && p.available)
                .map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => {
                      tapFeedback();
                      setPlanetId(p.id);
                    }}
                    style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 2.5, borderColor: colors.ink, backgroundColor: p.id === planetId ? p.colour : colors.white }}
                  >
                    <Text style={{ fontFamily: fonts.heading, fontSize: 14, color: colors.ink }}>Planet {p.id}</Text>
                  </Pressable>
                ))}
            </View>
            <Body style={{ fontSize: 15, color: colors.inkSoft, marginTop: 6 }}>
              {reportPlanet.name} · {reportPlanet.sounds.join(' ')}
            </Body>
            <SoundRow label="Solid" sounds={report.solid} colour={colors.leaf} />
            <SoundRow label="Working on" sounds={report.workingOn} colour={colors.star} />
            <SoundRow label="Not started" sounds={report.notStarted} colour={colors.creamDeep} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <Stat value={String(report.wordsRead)} label={`words read on Planet ${planetId}`} />
              <Stat value={String(week.length)} label="sessions this week" />
              <Stat value={String(minutes)} label="minutes this week" />
            </View>
            {report.tip ? (
              <View style={{ marginTop: 14, backgroundColor: colors.cream, borderRadius: 14, padding: 12, borderWidth: 2, borderColor: colors.creamDeep }}>
                <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: colors.ink }}>Try at home</Text>
                <Body style={{ fontSize: 15 }}>{report.tip}</Body>
              </View>
            ) : null}
            <Body style={{ fontSize: 13, color: colors.inkSoft, marginTop: 12 }}>
              Zib never marks how a child says a sound. Answers are marked by tapping only, so speech differences never count against them.
            </Body>
          </Card>
        ) : (
          <Body>No children added yet.</Body>
        )}

        <Card style={{ marginRight: 6 }}>
          <H2>Settings</H2>
          <Text style={{ fontFamily: fonts.heading, fontSize: 17, color: colors.ink, marginTop: 12 }}>Questions per session</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
            {[6, 8, 12].map((n) => (
              <Pressable
                key={n}
                onPress={() => {
                  tapFeedback();
                  updateSettings({ sessionLength: n });
                }}
                style={{ paddingHorizontal: 18, paddingVertical: 8, borderRadius: 12, borderWidth: 3, borderColor: colors.ink, backgroundColor: settings.sessionLength === n ? colors.star : colors.white }}
              >
                <Text style={{ fontFamily: fonts.headingBold, fontSize: 18, color: colors.ink }}>{n}</Text>
              </Pressable>
            ))}
          </View>
          <Toggle
            label={'"Say it to your alien!" moments'}
            help="A pause for your child to say the word out loud. Nothing is recorded."
            value={settings.sayItMoments}
            onChange={(v) => updateSettings({ sayItMoments: v })}
          />
          <Toggle label="Sound effects" value={settings.soundEffects} onChange={(v) => updateSettings({ soundEffects: v })} />
          <ReadAloudSetting />
        </Card>

        <Card style={{ marginRight: 6 }}>
          <H2>Children</H2>
          {profiles.map((p) => (
            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: p.colour, borderWidth: 2, borderColor: colors.ink }} />
              {renaming?.id === p.id ? (
                <TextInput
                  value={renaming.name}
                  onChangeText={(t) => setRenaming({ id: p.id, name: t })}
                  maxLength={16}
                  autoFocus
                  onSubmitEditing={async () => {
                    if (renaming.name.trim()) await app.renameProfile(p.id, renaming.name);
                    setRenaming(null);
                  }}
                  style={{ flex: 1, borderWidth: 2, borderColor: colors.ink, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, fontFamily: fonts.body, fontSize: 17, color: colors.ink }}
                />
              ) : (
                <Text style={{ flex: 1, fontFamily: fonts.heading, fontSize: 18, color: colors.ink }}>{p.name}</Text>
              )}
              <SmallLink
                label={renaming?.id === p.id ? 'Save' : 'Rename'}
                onPress={async () => {
                  if (renaming?.id === p.id) {
                    if (renaming.name.trim()) await app.renameProfile(p.id, renaming.name);
                    setRenaming(null);
                  } else setRenaming({ id: p.id, name: p.name });
                }}
              />
              <SmallLink label="Reset" onPress={() => setConfirm({ kind: 'reset', id: p.id, name: p.name })} />
              <SmallLink label="Remove" danger onPress={() => setConfirm({ kind: 'delete', id: p.id, name: p.name })} />
            </View>
          ))}
          {adding ? (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, alignItems: 'center' }}>
              <TextInput
                value={newName}
                onChangeText={setNewName}
                placeholder="First name"
                placeholderTextColor={colors.inkSoft}
                maxLength={16}
                autoFocus
                style={{ flex: 1, borderWidth: 2, borderColor: colors.ink, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontFamily: fonts.body, fontSize: 17, color: colors.ink }}
              />
              <Button
                label="Add"
                size="sm"
                disabled={!newName.trim()}
                onPress={async () => {
                  const p = await app.addProfile(newName, alienPalette[profiles.length % alienPalette.length]);
                  setNewName('');
                  setAdding(false);
                  setChildId(p.id);
                }}
              />
            </View>
          ) : profiles.length < profileLimit ? (
            <Button label="+ Add a child" size="sm" colour={colors.white} onPress={() => setAdding(true)} style={{ marginTop: 14, alignSelf: 'flex-start' }} />
          ) : (
            <Body style={{ fontSize: 14, color: colors.inkSoft, marginTop: 12 }}>
              {settings.familyPlan
                ? `The family plan allows up to ${profileLimit} children.`
                : `The free version has ${FREE_PROFILE_LIMIT} child profile. The family plan adds up to 4.`}
            </Body>
          )}
        </Card>

        <Card colour={colors.creamDeep} style={{ marginRight: 6 }}>
          <H2>Family plan</H2>
          <Body style={{ fontSize: 15, marginTop: 4 }}>
            Planets 3 to 6, Mission Day practice, up to 4 children, extra dress-up outfits, the shareable report and every future game. Planets 1 and 2 stay free. Payments will go through Google Play.
          </Body>
          <Toggle
            label="Unlock for testing"
            help="Testing only, before Google Play billing is added. Remove before release."
            value={settings.familyPlan}
            onChange={(v) => updateSettings({ familyPlan: v })}
          />
          <Toggle
            label="Open Planet 2 now"
            help="Testing only: lets you try Planet 2 without finishing Planet 1."
            value={settings.skipPlanetOrder}
            onChange={(v) => updateSettings({ skipPlanetOrder: v })}
          />
        </Card>

        <UpdatesCard />

        <Card style={{ marginRight: 6 }}>
          <H2>Privacy</H2>
          <Body style={{ fontSize: 15, marginTop: 4 }}>
            Everything stays on this phone: no accounts, no ads and no tracking. The microphone is only used when "Zib listens" is on, and only to spot the word being read; speech is checked on this phone and nothing is recorded, saved or sent. Removing a child deletes their progress for good.
          </Body>
          <Body style={{ fontSize: 13, color: colors.inkSoft, marginTop: 10 }}>
            Tiny Wins Learning {Constants.expoConfig?.version ?? ''} · tinywinslearning.com
          </Body>
        </Card>
      </ScrollView>

      <ConfirmModal
        visible={!!confirm}
        title={confirm?.kind === 'delete' ? `Remove ${confirm?.name}?` : `Reset ${confirm?.name}'s progress?`}
        message={
          confirm?.kind === 'delete'
            ? 'This deletes their profile and all their progress from this phone. It cannot be undone.'
            : 'Their sounds, stars and rescued aliens go back to the start. It cannot be undone.'
        }
        confirmLabel={confirm?.kind === 'delete' ? 'Remove' : 'Reset'}
        danger
        onCancel={() => setConfirm(null)}
        onConfirm={async () => {
          if (!confirm) return;
          if (confirm.kind === 'delete') {
            await app.removeProfile(confirm.id);
            if (childId === confirm.id) setChildId(profiles.find((p) => p.id !== confirm.id)?.id ?? null);
          } else {
            await app.resetProgress(confirm.id);
          }
          setConfirm(null);
          setRefresh((n) => n + 1);
        }}
      />
    </Screen>
  );
}

/** "Zib listens when your child reads aloud": switch plus the permission and speech-pack steps. */
function ReadAloudSetting() {
  const { settings, updateSettings } = useApp();
  const supported = listeningSupported();
  const [note, setNote] = useState<string | null>(null);
  const [needsModel, setNeedsModel] = useState(false);

  useEffect(() => {
    if (!supported || !settings.readAloud) return;
    (async () => {
      if (!(await micGranted())) setNote('Microphone is off for this app, so Zib uses a tap button. Switch this off and on again to allow it.');
      else if ((await offlineModelState()) === 'missing') {
        setNeedsModel(true);
        setNote("This phone needs Google's offline English speech pack before Zib can listen.");
      }
    })();
  }, [supported, settings.readAloud]);

  const turnOn = async () => {
    setNote(null);
    setNeedsModel(false);
    const mic = await requestMic();
    if (!mic.granted) {
      await updateSettings({ readAloud: false, readAloudSetupDone: true });
      setNote(
        mic.canAskAgain
          ? 'Microphone not allowed, so listening stays off.'
          : "Microphone is blocked for this app. Allow it in your phone's Settings > Apps > Tiny Wins Learning > Permissions, then switch this on.",
      );
      return;
    }
    await updateSettings({ readAloud: true, readAloudSetupDone: true });
    if ((await offlineModelState()) === 'missing') {
      setNeedsModel(true);
      setNote("One more step: this phone needs Google's offline English speech pack (a one-off download, best on Wi-Fi).");
    }
  };

  return (
    <View>
      <Toggle
        label="Zib listens when your child reads aloud"
        help="An extra celebration when Zib hears the word. Checked on this phone only; nothing is recorded. Never marks your child down."
        value={supported && settings.readAloud}
        onChange={(v) => (v ? turnOn() : updateSettings({ readAloud: false, readAloudSetupDone: true }))}
      />
      {!supported ? (
        <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft, marginTop: 6 }}>
          Listening works in the installed app. It isn't available in Expo Go or the web preview.
        </Text>
      ) : null}
      {note ? <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.coral, marginTop: 6 }}>{note}</Text> : null}
      {needsModel ? (
        <Button
          label="Download speech pack"
          size="sm"
          colour={colors.white}
          style={{ marginTop: 10, alignSelf: 'flex-start' }}
          onPress={async () => {
            const r = await downloadOfflineModel();
            setNeedsModel(false);
            setNote(r === 'started' ? 'Download started. Listening will work once it finishes.' : "Couldn't start the download. Try again on Wi-Fi.");
          }}
        />
      ) : null}
    </View>
  );
}

function SoundRow({ label, sounds, colour }: { label: string; sounds: string[]; colour: string }) {
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: colors.ink }}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap', minHeight: 36 }}>
        {sounds.length ? (
          sounds.map((s) => (
            <View key={s} style={{ width: 38, height: 38, borderRadius: 10, borderWidth: 2.5, borderColor: colors.ink, backgroundColor: colour, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.readBold, fontSize: 22, color: colors.ink, marginTop: -2 }}>{s}</Text>
            </View>
          ))
        ) : (
          <Text style={{ fontFamily: fonts.body, fontSize: 15, color: colors.inkSoft }}>None yet</Text>
        )}
      </View>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flexGrow: 1, minWidth: 90, backgroundColor: colors.cream, borderRadius: 14, padding: 10, alignItems: 'center' }}>
      <Text style={{ fontFamily: fonts.headingBold, fontSize: 26, color: colors.ink }}>{value}</Text>
      <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft, textAlign: 'center' }}>{label}</Text>
    </View>
  );
}

function Toggle({ label, help, value, onChange }: { label: string; help?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.heading, fontSize: 17, color: colors.ink }}>{label}</Text>
        {help ? <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft }}>{help}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.leaf, false: colors.lockGrey }} thumbColor={colors.white} />
    </View>
  );
}

function SmallLink({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      hitSlop={8}
    >
      <Text style={{ fontFamily: fonts.heading, fontSize: 15, color: danger ? colors.coral : colors.sky, textDecorationLine: 'underline' }}>{label}</Text>
    </Pressable>
  );
}

/** Shows which update is running, with a button to fetch a newer one straight away. */
function UpdatesCard() {
  const [status, setStatus] = useState<CheckResult | 'checking' | null>(null);
  const [details, setDetails] = useState<string[] | null>(null);
  const message: Record<CheckResult | 'checking', string> = {
    checking: 'Checking…',
    none: 'You have the newest version.',
    reloading: 'New version found. Restarting…',
    failed: "Couldn't reach the update server. Check the internet connection and try again.",
    off: 'Updates are off in this version.',
  };
  return (
    <Card style={{ marginRight: 6 }}>
      <H2>App updates</H2>
      <Body style={{ fontSize: 15, marginTop: 4 }}>{runningLabel()}</Body>
      {updatesEnabled() ? (
        <Button
          label={status === 'checking' ? 'Checking…' : 'Check for updates'}
          size="sm"
          colour={colors.white}
          style={{ marginTop: 12, alignSelf: 'flex-start' }}
          onPress={async () => {
            if (status === 'checking') return;
            setStatus('checking');
            setStatus(await checkNow());
          }}
        />
      ) : null}
      {status && status !== 'checking' ? <Body style={{ fontSize: 14, color: colors.inkSoft, marginTop: 8 }}>{message[status]}</Body> : null}
      <Pressable
        onPress={async () => {
          tapFeedback();
          setDetails(details ? null : await updateDetails());
        }}
        style={{ marginTop: 10 }}
      >
        <Text style={{ fontFamily: fonts.heading, fontSize: 14, color: colors.sky }}>{details ? 'Hide details' : 'Show details'}</Text>
      </Pressable>
      {details ? (
        <View style={{ marginTop: 6, gap: 2 }}>
          {details.map((l, i) => (
            <Text key={i} style={{ fontFamily: fonts.body, fontSize: 12, color: colors.inkSoft }} selectable>
              {l}
            </Text>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
