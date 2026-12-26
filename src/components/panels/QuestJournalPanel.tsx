import React, { useState } from 'react';
import { Award, Check, Compass, ScrollText } from 'lucide-react';
import { ITEMS } from '../../game/itemsData';
import { ACHIEVEMENTS, QUESTS } from '../../game/questData';
import { getObjectiveProgress } from '../../game/survivalRules';
import { HudSnapshot, QuestDef } from '../../game/types';
import { AchievementEmblem } from '../AdventureIcons';
import { ItemIcon } from '../ItemIcon';
import { playUiSound } from '../uiSound';

type JournalSection = 'quests' | 'achievements';

interface QuestJournalPanelProps {
  hud: HudSnapshot;
}

function QuestEntry({ q, hud }: { q: QuestDef; hud: HudSnapshot }) {
  const done = hud.completedQuests.includes(q.id);
  const totalReq = q.objectives.reduce((s, o) => s + o.required, 0);
  const totalProg = q.objectives.reduce(
    (s, o) => s + Math.min(o.required, getObjectiveProgress(o, hud.counters, hud.discoveredRegions)),
    0
  );
  const pct = totalReq > 0 ? Math.round((totalProg / totalReq) * 100) : 0;

  return (
    <div
      className={`rounded-lg border-2 p-3.5 transition-colors ${
        done
          ? 'bg-[#dbe8c8]/72 border-[#5b8747]'
          : 'bg-[#fffaf0]/62 border-[#9e7142]/55'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#70462C]">
            Chapter {q.stage}
          </span>
          <h4 className="font-display text-[17px] tracking-[0.045em] text-[#2d1c10] leading-tight">
            {q.title}
          </h4>
        </div>
        {done ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#397C49] text-[#f6f8ec] font-display text-[10px] tracking-[0.05em]">
            <Check size={11} /> Complete
          </span>
        ) : (
          <span className="font-mono text-xs font-bold text-[#70462C] tabular-nums">{pct}%</span>
        )}
      </div>

      <p className="text-[12px] text-[#4a321d] mt-1 leading-relaxed">{q.summary}</p>

      {/* Progress Meter */}
      <div className="adv-meter-track h-2 w-full mt-2.5">
        <div
          className="adv-meter-fill"
          style={{
            width: `${pct}%`,
            background: done
              ? 'linear-gradient(90deg, #397C49 0%, #76A85B 100%)'
              : 'linear-gradient(90deg, #c78d24 0%, #F4C45B 100%)',
          }}
        />
      </div>

      <div className="mt-2.5 space-y-1">
        {q.objectives.map((o) => {
          const prog = getObjectiveProgress(o, hud.counters, hud.discoveredRegions);
          const complete = prog >= o.required;
          return (
            <div
              key={o.id}
              className={`flex items-center justify-between gap-2 text-[12px] ${
                complete ? 'text-[#2c6638] line-through' : 'text-[#2d1c10] font-medium'
              }`}
            >
              <span>{o.label}</span>
              <span className="font-mono font-bold tabular-nums text-[#70462C]">
                {prog}/{o.required}
              </span>
            </div>
          );
        })}
      </div>

      {/* Rewards row */}
      {q.rewards.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-[#8a5a32]/20 flex flex-wrap items-center gap-3">
          <span className="font-display text-[10px] tracking-[0.06em] text-[#70462C]">
            Rewards:
          </span>
          {q.rewards.map((rw) => {
            const def = ITEMS[rw.itemId];
            return (
              <span
                key={rw.itemId}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2d1c10]"
              >
                {def && <ItemIcon icon={def.icon} color={def.color} size={15} />}
                {def?.name ?? rw.itemId} ×{rw.quantity}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const QuestJournalPanel: React.FC<QuestJournalPanelProps> = ({ hud }) => {
  const [section, setSection] = useState<JournalSection>('quests');

  const mainQuests = QUESTS.filter((q) => !hud.completedQuests.includes(q.id) && q.stage <= 2);
  const explorationQuests = QUESTS.filter((q) => !hud.completedQuests.includes(q.id) && q.stage >= 3);
  const completedQuests = QUESTS.filter((q) => hud.completedQuests.includes(q.id));

  return (
    <div className="space-y-4">
      {/* Sub-navigation between Journal & Achievements */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playUiSound('select');
              setSection('quests');
            }}
            className={`adv-btn px-4 py-2 text-[13px] ${
              section === 'quests' ? 'adv-btn-gold' : 'adv-btn-wood'
            }`}
          >
            <ScrollText size={15} />
            <span className="pt-[1px]">
              Quests ({hud.completedQuests.length}/{QUESTS.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              playUiSound('select');
              setSection('achievements');
            }}
            className={`adv-btn px-4 py-2 text-[13px] ${
              section === 'achievements' ? 'adv-btn-gold' : 'adv-btn-wood'
            }`}
          >
            <Award size={15} />
            <span className="pt-[1px]">
              Achievements ({hud.unlockedAchievements.length}/{ACHIEVEMENTS.length})
            </span>
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#E6CF9D]">
          <Compass size={14} className="text-[#F4C45B]" />
          Day {hud.dayCount} · {hud.discoveredRegions.length}/8 Regions
        </span>
      </div>

      {/* Aged Parchment Book Surface */}
      <div className="adv-parchment adv-parchment-line p-4 sm:p-5 space-y-5">
        {section === 'quests' && (
          <>
            {mainQuests.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="font-display text-[19px] tracking-[0.055em] text-[#5e3819] border-b-2 border-[#8a5a32]/35 pb-1">
                  Main Objectives &amp; Survival Tasks
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {mainQuests.map((q) => (
                    <QuestEntry key={q.id} q={q} hud={hud} />
                  ))}
                </div>
              </section>
            )}

            {explorationQuests.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="font-display text-[19px] tracking-[0.055em] text-[#176B68] border-b-2 border-[#176B68]/30 pb-1">
                  Exploration &amp; Discoveries
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {explorationQuests.map((q) => (
                    <QuestEntry key={q.id} q={q} hud={hud} />
                  ))}
                </div>
              </section>
            )}

            {completedQuests.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="font-display text-[19px] tracking-[0.055em] text-[#2c6638] border-b-2 border-[#397C49]/30 pb-1">
                  Completed Quests
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {completedQuests.map((q) => (
                    <QuestEntry key={q.id} q={q} hud={hud} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {section === 'achievements' && (
          <section className="space-y-3">
            <h3 className="font-display text-[20px] tracking-[0.055em] text-[#5e3819] border-b-2 border-[#8a5a32]/35 pb-1">
              Survivor Milestones
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ACHIEVEMENTS.map((a) => {
                const unlocked = hud.unlockedAchievements.includes(a.id);
                return (
                  <div
                    key={a.id}
                    className={`rounded-xl border-2 p-3.5 flex items-center gap-3 ${
                      unlocked
                        ? 'bg-gradient-to-b from-[#fff3cf] to-[#edd393] border-[#c78d24] shadow-md'
                        : 'bg-[#e1d1ae] border-[#9b805e]/55'
                    }`}
                  >
                    <div className="shrink-0">
                      <AchievementEmblem icon={a.icon} unlocked={unlocked} size={46} />
                    </div>
                    <div className="min-w-0">
                      <div
                        className={`font-display text-[15px] tracking-[0.045em] leading-tight ${
                          unlocked ? 'text-[#3a220d]' : 'text-[#54402b]'
                        }`}
                      >
                        {a.title}
                      </div>
                      <p className="text-[11.5px] text-[#4e3824] mt-0.5 leading-snug">
                        {a.description}
                      </p>
                      <span
                        className={`inline-block mt-1 font-mono text-[10px] font-bold uppercase tracking-wider ${
                          unlocked ? 'text-[#286c36]' : 'text-[#6e5a42]'
                        }`}
                      >
                        {unlocked ? 'Unlocked' : 'Locked'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
