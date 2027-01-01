(function () {
    let tooltipDictionary = {};
    const statContexts = new WeakMap();
    const keywordIconBasePath = 'images/keyword-icons/reference/';
    const keywordIcons = {
        '장벽': ['barrier.png', '#628da5'],
        '출혈': ['bleed.png', '#b75a64'],
        '반격': ['counter.png', '#628da5'],
        '창의': ['creativity.png', '#b75a64'],
        '죽음 저항': ['death-resistance.png', '#5e9177'],
        '배아': ['derived-card.png', '#c79374'],
        '몽인': ['dream-lure.png', '#aa71ae'],
        '공감': ['empathy.png', '#aa71ae'],
        '정신적 외상': ['empathy.png', '#aa71ae'],
        '두려움 고착': ['empathy.png', '#aa71ae'],
        '인내': ['endurance.png', '#c79374'],
        '침식': ['erosion.png', '#aa71ae'],
        '광상': ['fantasy.png', '#5e9177'],
        '운명 재단': ['fate-judgment.png', '#aa71ae'],
        '손상': ['fragile.png', '#aa71ae'],
        '경계': ['guard.png', '#628da5'],
        '강생 의식': ['incarnation-ritual.png', '#628da5'],
        '도취': ['intoxication.png', '#b75a64'],
        '약속': ['intoxication.png', '#b75a64'],
        '영혼 탈취': ['intoxication.png', '#b75a64'],
        '활염': ['living-flame.png', '#b75a64'],
        '연소': ['living-flame.png', '#b75a64'],
        '폭염': ['living-flame.png', '#b75a64'],
        '옛날 잔재': ['old-ember.png', '#9f6aac'],
        '중독': ['poison.png', '#aa71ae'],
        '희생': ['sacrifice.png', '#628da5'],
        '죄의 낙인': ['sin-mark.png', '#aa71ae'],
        '강탈': ['steal.png', '#aa71ae'],
        '차원 이동': ['dimensional-travel.png', '#936394'],
        '특이점 프리즘': ['dimensional-travel.png', '#936394'],
        '특이점 도약': ['dimensional-travel.png', '#936394'],
        '특이점 신호': ['dimensional-travel.png', '#936394'],
        '직명': ['weave-fate.png', '#946495'],
        '우종': ['praise-seed.png', '#ffffff'],
        '지연 희생': ['delayed-sacrifice.png', '#c79374'],
        '잔해': ['remains.png', '#a1525a'],
        '부활': ['revival.png', '#5d9278'],
        '둔화': ['slow.png', '#966697'],
        '회귀': ['return.png', '#ffffff'],
        '음엔트로피': ['negative-entropy.png', '#ffffff'],
        '힘 감소': ['strength-down.png', '#976798'],
        '사냥': ['group-hunt.png', '#628da5'],
        '집단 사냥': ['group-hunt.png', '#628da5'],
        '동결': ['special.png', '#628da5'],
        '서리 방패': ['special.png', '#76aac8'],
        '뼈를 에는 일격': ['special.png', '#76aac8'],
        '힘': ['strength.png', '#5e9177'],
        '소용돌이 장전': ['vortex-loading.png', '#628da5'],
        '취약': ['vulnerability.png', '#b75a64'],
        '허약': ['weakness.png', '#aa71ae']
    };
    keywordIcons['봉인'] = ['seal.webp', '#aa71ae'];
    keywordIcons['실명'] = ['blind.webp', '#aa71ae'];
    [
        '소모', '보유', '예비', '유지', '발견', '준비', '관통 피해', '촉수 피해', '영지 각성',
        '여파', '포식', '과식', '봉헌', '축복', '선물', '대가', '배아 융합', '초차원 공간',
        '명계', '공명', '인지 착란', '제의', '의식', '초거리', '워프', '은유',
        '피의 맹세', '연결 해제'
    ].forEach(keyword => {
        keywordIcons[keyword] = ['special.png', '#c79374'];
    });

    keywordIcons['봉헌'] = ['caraboo-apple.png', '#c4cad2'];
    keywordIcons['과식'] = ['caraboo-apple.png', '#c4cad2'];
    // Current client (res153): State 149789 / 149930 -> Battle_Card_Buff_093,
    // State 149791 -> Battle_Card_Buff_094.
    keywordIcons['암류'] = ['../original/battle_card_buff_093.png', '#bb646d'];
    keywordIcons['자신의 죄'] = ['../original/battle_card_buff_094.png', '#76aac8'];

    keywordIcons['허무'] = ['../inline/battle_card_buff_016.png', '#c48662'];
    keywordIcons['공허'] = ['../inline/battle_card_buff_027.png', '#b6ad65'];
    keywordIcons['보존'] = ['../original/icons_buff_016.png', '#c79374'];

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function renderKeywordTrigger(keyword, tooltipKeyword = keyword) {
        const entry = tooltipDictionary[tooltipKeyword];
        const metadata = entry && typeof entry === 'object' ? entry : {};
        const icon = metadata.clientTag ? null : keywordIcons[tooltipKeyword];
        const iconPath = metadata.icon || (icon ? `${keywordIconBasePath}${icon[0]}` : '');
        const color = metadata.color || icon?.[1];
        const iconMarkup = iconPath
            ? `<img class="keyword-icon" src="${escapeHtml(iconPath)}" alt="" aria-hidden="true">`
            : '';
        const iconClass = iconPath ? ' keyword-iconized' : '';
        const colorStyle = color ? ` style="--keyword-color:${escapeHtml(color)}"` : '';
        if (metadata.clientTag && !metadata.description) {
            return `<strong class="keyword-text"${colorStyle}>${iconMarkup}<span>${escapeHtml(keyword)}</span></strong>`;
        }
        return `<strong class="tooltip-trigger${iconClass}" data-keyword="${escapeHtml(tooltipKeyword)}" tabindex="0"${colorStyle}>${iconMarkup}<span>${escapeHtml(keyword)}</span></strong>`;
    }

    function renderCost(cost) {
        if (!cost) return '';
        return `<span class="character-effect-cost">${renderCostText(cost)}</span>`;
    }

    function renderCostText(cost) {
        const value = cost.type === '광기' ? renderCombatAmount(cost.value, 'madness') : escapeHtml(cost.value);
        return `${escapeHtml(cost.type)} ${value}`;
    }

    const combatAmountKinds = { Damage: 'damage', Block: 'shield', Energy: 'madness', Heal: 'healing' };
    const keyEnergyBeforeAmount = /은열쇠\s*에너지(?:를|가|의)?\s*$/;
    const keyEnergyAfterAmount = /^은열쇠\s*에너지/;

    function renderCombatAmount(value, kind) {
        return `<span class="character-combat-amount character-combat-amount--${kind}">${escapeHtml(value)}</span>`;
    }

    function afterCombatAmount(text) {
        return text.replace(/^(?:pt)?\s*(?:에 해당하는|만큼(?:의)?|에서의?|의|를|을|씩)?\s*/, '');
    }

    function renderCombatAmounts(segment, nextLabel = '') {
        const amount = /(?<![\d.,A-Za-z])(?:(?:공격력|방어력|체력)(?:의)?[ \t]*)?[+-]?\d+(?:,\d{3})*(?:\.\d+)?(?:[ \t]*%?[ \t]*[~～/][ \t]*\d+(?:,\d{3})*(?:\.\d+)?)*(?:[ \t]*%)?/g;
        const kinds = [
            ['key-energy', keyEnergyAfterAmount, keyEnergyBeforeAmount],
            ['damage', /^(?:(?:고정|보너스|추가|촉수|관통)\s*)?피해(?!량|율|\s*계수)/, /(?<!크리티컬 )피해(?:량)?(?:을|를|이|가)?\s*$/],
            ['shield', /^(?:지연\s*)?(?:방어막|보호막|실드)/, /(?:방어막|보호막|실드)(?:량)?(?:을|를|이|가)?\s*$/],
            ['madness', /^광기(?!\s*폭발)/, /광기(?:량)?(?:을|를|이|가)?\s*$/],
            ['healing', /^(?:(?:최대\s*)?(?:HP|생명력)(?:을|를)?\s*)?(?:회복|치유)/, /(?:회복량|치유량)(?:을|를|이|가)?\s*$/]
        ];
        const parts = [];
        let last = 0;
        for (const match of segment.matchAll(amount)) {
            const end = match.index + match[0].length;
            const after = afterCombatAmount(segment.slice(end) + nextLabel);
            if (/^(?:회(?!복)|턴|장|명|번|중첩|스택|배|확률)/.test(after)) continue;
            const before = segment.slice(0, match.index);
            const prefixKind = kinds.find(([, , prefix]) => prefix.test(before))?.[0];
            const kind = prefixKind === 'madness' || prefixKind === 'key-energy' ? prefixKind
                : kinds.find(([, suffix]) => suffix.test(after))?.[0] || prefixKind;
            if (!kind) continue;
            parts.push(escapeHtml(segment.slice(last, match.index)), renderCombatAmount(match[0], kind));
            last = end;
        }
        parts.push(escapeHtml(segment.slice(last)));
        return parts.join('');
    }

    function renderRichText(value, options = {}) {
        const text = options.preservePointUnit !== false ? String(value ?? '') : String(value ?? '').replace(
            /(<[A-Za-z][A-Za-z0-9_]*:[^<>]+>|[\d%])[^\S\r\n]*(?:포인트|점)(?=$|[^가-힣A-Za-z0-9]|의|을|이|가|은|과|과의|와|씩|당|마다|부터|까지|으로|로|에|만큼|보다|만)/g,
            '$1pt'
        );
        const plainKeywords = new Set(['영감', ...(options.plainKeywords || [])]);
        const tooltipAliases = {
            '고정 중독': '중독',
            '고정 반격': '반격',
            '고정 힘': '힘'
        };
        const activeAliases = Object.fromEntries(
            Object.entries(tooltipAliases).filter(([, tooltipKeyword]) => tooltipDictionary[tooltipKeyword])
        );
        const keywords = [...Object.keys(tooltipDictionary), ...Object.keys(activeAliases)]
            .filter(keyword => !tooltipDictionary[keyword]?.clientTag)
            .filter(keyword => !plainKeywords.has(activeAliases[keyword] || keyword))
            .sort((left, right) => right.length - left.length || left.localeCompare(right, 'ko'));
        const keywordPattern = keywords.length
            ? new RegExp(keywords.map(keyword => keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g')
            : null;

        function contextualTooltipKeyword(keyword, followingText) {
            if (keyword === '힘' && /^\s*(?:을|이)\s*[^,.!?\n]{0,120}?감소/.test(followingText)) {
                return '힘 감소';
            }
            return activeAliases[keyword] || keyword;
        }

        function isPlainUsage(keyword, precedingText, followingText) {
            if (keyword === '소모') {
                const isCardKeyword = /^\s*(?:$|[,.]|가\s*부여된|와\s*허무(?:가|\s+가)?\s*부여된)/.test(followingText);
                if (!isCardKeyword || followingText.startsWith('할 때마다')) return true;
                if (/(?:행동력|산출력|광기|은열쇠)\s*$/.test(precedingText)) return true;
            }
            if (keyword === '보유' && /(?:방어막|스택)(?:을)?\s*$/.test(precedingText)) return true;
            if (keyword === '보존' && /^(?:되|된|될|됩|됐|하|할|한|했)/.test(followingText)) return true;
            if (keyword === '포식' && /^자\s+군집/.test(followingText)) return true;
            if (keyword === '저주' && /^\s*방패/.test(followingText)) return true;
            if (keyword === '고유' && /(?:팀|파티)\s*$/.test(precedingText)) return true;
            if (keyword === '침식' && (/침식\s*$/.test(precedingText) || /(?:과 감염|하는 색채|\s*·\s*로탄)/.test(followingText))) return true;
            if (keyword === '침식' && /잠재의식의\s*$/.test(precedingText)) return true;
            if (keyword === '경계' && /^(?:를 베는 검|\s+너머의 (?:목소리|소리)|\s*\d+\s*장을?)/.test(followingText)) return true;
            if (keyword === '의식' && /풍요의\s*$/.test(precedingText)) return true;
            if (keyword === '준비' && /출[전격]\s*$/.test(precedingText) && /^\s*완료/.test(followingText)) return true;
            if (keyword === '허무' && /^의 종언/.test(followingText)) return true;
            if (keyword === '소멸' && /마땅한 고통의\s*$/.test(precedingText)) return true;
            if (keyword === '회귀' && (/고대 근원으로의\s*$/.test(precedingText) || /^\s*·\s*라모나/.test(followingText))) return true;
            if (keyword === '힘' && (/(?:해연의|동료의|친구의|보호의)\s*$/.test(precedingText) || /^이 곧 정의/.test(followingText))) return true;
            if (keyword === '반격' && /깊은 잠의\s*$/.test(precedingText)) return true;
            if (keyword === '장벽' && /부정형\s*$/.test(precedingText)) return true;
            if (keyword === '잔해' && /부패된\s*$/.test(precedingText)) return true;
            if (keyword === '사냥' && (/(?:끝없는|영혼)\s*$/.test(precedingText) || /^(?:떼|\s+무리|의 건트|\s+선언)/.test(followingText))) return true;
            if (keyword === '메아리' && /(?:과거의|잠결의|원초의|호숫가의)\s*$/.test(precedingText)) return true;
            if (keyword === '축복' && /기적의\s*$/.test(precedingText)) return true;
            if (keyword === '저주' && /흩날리는 눈의\s*$/.test(precedingText)) return true;
            return keyword === '광상' && (followingText.startsWith('곡') || followingText.startsWith('의 시편'));
        }

        function numericSuffix(followingText) {
            return followingText.match(/^\d+/)?.[0] || '';
        }

        function hasNumericSuffix(followingText) {
            return /^\d/.test(followingText);
        }

        function renderBareText(segment, nextLabel = '') {
            if (!keywordPattern) return renderCombatAmounts(segment, nextLabel);

            const parts = [];
            let lastIndex = 0;
            segment.replace(keywordPattern, (keyword, offset) => {
                const before = segment[offset - 1] || '';
                const after = segment[offset + keyword.length] || '';
                const followingText = segment.slice(offset + keyword.length);
                const isKoreanInflection = keyword === '동결' && /^(?:한다|하고|합니다|된|되지)/.test(followingText);
                if (/[가-힣A-Za-z0-9]/.test(before) || (/[A-Za-z0-9]/.test(after) && !hasNumericSuffix(followingText) && !isKoreanInflection)) return keyword;
                if (isPlainUsage(keyword, segment.slice(0, offset), followingText)) return keyword;

                const precedingSegment = segment.slice(lastIndex, offset);
                const matchedPrefix = precedingSegment.match(/(임시|영구|고정)\s*$/);
                const prefixMatch = matchedPrefix?.[1] === '임시' && keyword === '특이점 프리즘'
                    ? null
                    : matchedPrefix;
                const suffix = numericSuffix(followingText);
                const displayKeyword = `${prefixMatch ? `${prefixMatch[1]} ` : ''}${keyword}${suffix}`;
                const plainTextEnd = prefixMatch ? precedingSegment.length - prefixMatch[0].length : precedingSegment.length;
                parts.push(renderCombatAmounts(precedingSegment.slice(0, plainTextEnd), displayKeyword));
                parts.push(renderKeywordTrigger(displayKeyword, contextualTooltipKeyword(keyword, followingText)));
                lastIndex = offset + keyword.length + suffix.length;
                return keyword;
            });
            parts.push(renderCombatAmounts(segment.slice(lastIndex), nextLabel));
            return parts.join('');
        }

        const parts = [];
        let lastIndex = 0;
        text.replace(/<([A-Za-z][A-Za-z0-9_]*):([^<>]*)>|\[([^\]]+)\]/g, (match, clientTag, label, bracketKeyword, offset) => {
            parts.push(renderBareText(text.slice(lastIndex, offset), label || bracketKeyword));
            if (clientTag) {
                const entry = tooltipDictionary[clientTag];
                const isKeyEnergy = clientTag === 'Energy' && (
                    keyEnergyBeforeAmount.test(text.slice(0, offset)) ||
                    keyEnergyAfterAmount.test(afterCombatAmount(text.slice(offset + match.length)))
                );
                const amountKind = isKeyEnergy ? 'key-energy'
                    : Object.hasOwn(combatAmountKinds, clientTag) && combatAmountKinds[clientTag];
                parts.push(amountKind && /\d/.test(label)
                    ? renderCombatAmount(label.trim(), amountKind)
                    : entry?.clientTag
                    ? `${label.trim() ? '' : ' '}${renderKeywordTrigger(label.trim() || entry.name, clientTag)}${label.trim() ? '' : ' '}`
                    : escapeHtml(label));
                lastIndex = offset + match.length;
                return match;
            }
            const keyword = bracketKeyword;
            const followingText = text.slice(offset + match.length);
            const labeledKeyword = keywords.find(baseKeyword => keyword.startsWith(`${baseKeyword}:`));
            const numericBaseKeyword = keywords.find(baseKeyword =>
                keyword.startsWith(baseKeyword) && /^\s*\d+$/.test(keyword.slice(baseKeyword.length))
            );
            const numericKeywordSuffix = numericBaseKeyword ? keyword.slice(numericBaseKeyword.length) : '';
            const plainUsageKeyword = numericBaseKeyword || keyword;
            if (labeledKeyword) {
                parts.push(`[${renderBareText(keyword)}]`);
            } else if (isPlainUsage(plainUsageKeyword, text.slice(0, offset), followingText)) {
                parts.push(escapeHtml(keyword));
            } else if (numericBaseKeyword) {
                const tooltipKeyword = activeAliases[numericBaseKeyword] || numericBaseKeyword;
                parts.push(/^\d/.test(numericKeywordSuffix)
                    ? renderKeywordTrigger(keyword, tooltipKeyword)
                    : `${renderKeywordTrigger(numericBaseKeyword, tooltipKeyword)}${escapeHtml(numericKeywordSuffix)}`);
            } else {
                const prefixMatch = keyword.match(/^(임시|영구|고정)\s+(.+)$/);
                const baseKeyword = prefixMatch?.[2];
                const tooltipKeyword = activeAliases[keyword] || (baseKeyword && tooltipDictionary[baseKeyword] ? baseKeyword : keyword);
                const keepTemporaryPlain = prefixMatch?.[1] === '임시' && baseKeyword === '특이점 프리즘';
                parts.push(tooltipDictionary[tooltipKeyword]
                    ? keepTemporaryPlain
                        ? `${escapeHtml(`${prefixMatch[1]} `)}${renderKeywordTrigger(baseKeyword, tooltipKeyword)}`
                        : renderKeywordTrigger(keyword, contextualTooltipKeyword(tooltipKeyword, followingText))
                    : `<strong>${escapeHtml(keyword)}</strong>`);
            }
            lastIndex = offset + match.length;
            return match;
        });
        parts.push(renderBareText(text.slice(lastIndex)));

        const lines = parts.join('').split('\n');
        let html = '';
        let listOpen = false;

        lines.forEach((line, index) => {
            const listItem = line.match(/^-\s+(.*)$/);
            if (listItem) {
                if (!listOpen) {
                    html += '<ul class="character-effect-rich-list">';
                    listOpen = true;
                }
                html += `<li>${listItem[1]}</li>`;
                return;
            }

            if (listOpen) {
                html += '</ul>';
                listOpen = false;
            }
            html += line;
            if (index < lines.length - 1 && !lines[index + 1].match(/^-\s+/)) html += '<br>';
        });

        if (listOpen) html += '</ul>';
        return html;
    }

    function getDefaultLevel(levels) {
        return levels?.length ? levels[levels.length - 1].level : '';
    }

    function getBreakthroughVariant(effect, selectedBreakthrough = 0) {
        const variants = (effect.breakthroughs || [])
            .filter(variant => Number(variant.stage) <= Number(selectedBreakthrough))
            .sort((left, right) => Number(left.stage) - Number(right.stage));

        const result = variants.reduce((current, variant) => {
            const nextEffect = variant.effect || current.effect;
            // A replacement template defines its own positional argument order.
            // Appended effects and named updates still inherit unchanged fields.
            const replacesArguments = variant.effect && /(?:\b[lmn]\b|\*n)/.test(variant.effect);
            const mergedLevels = variant.levels && !replacesArguments
                ? variant.levels.map((level, index) => ({
                    ...(current.levels?.find(currentLevel => String(currentLevel.level) === String(level.level)) || current.levels?.[index] || {}),
                    ...level
                }))
                : variant.levels || current.levels;
            return {
                ...current,
                ...variant,
                effect: variant.append ? `${nextEffect} ${variant.append}` : nextEffect,
                levels: mergedLevels
            };
        }, effect);
        return result.cardSuffix ? {...result, effect: `${result.effect} ${result.cardSuffix}`} : result;
    }

    function statScaledParts(text, stats, explicitSelfParameters = false, precedingText = '') {
        const attributes = { '공격력': 'attack', '방어력': 'defense', '체력': 'physique' };
        const parts = [];
        const pattern = /(공격력|방어력|체력)(?:의)?\s*(\d[\d,]*(?:\.\d+)?(?:\s*%?\s*[~～/]\s*\d[\d,]*(?:\.\d+)?)*)\s*%(?:\s*의(?=\s*(?:피해|방어막|실드|힘|중독|반격|HP)))?/g;
        for (const match of String(text).matchAll(pattern)) {
            const prefix = (precedingText + text.slice(0, match.index)).split(/[.。!;\n]/).at(-1);
            // These values belong to a different combat entity, not this character.
            if (!explicitSelfParameters && /(?:적|대상|상대|파티|팀|아군|동료|다른 각성체|선택한 각성체)(?:의|이 보유한|가 보유한)?\s*(?:(?:기본|최대|전체|총합)\s*)?$/.test(prefix)) continue;
            const attribute = attributes[match[1]], base = stats?.[attribute];
            if (!Number.isFinite(base)) continue;
            const values = match[2].match(/\d[\d,]*(?:\.\d+)?/g);
            const scale = value => Math.round(base * Number(value.replaceAll(',', '')) / 100);
            const display = match[2].replaceAll('%', '').replace(/\d[\d,]*(?:\.\d+)?/g, value => scale(value).toLocaleString('ko-KR', { maximumFractionDigits: 2 }));
            parts.push({ start: match.index, index: match.index + match[0].length, attribute,
                amount: scale(values[0]), display });
        }
        return parts;
    }

    function starlightStats(rule, level, potency, equipment = 0) {
        const maxLevel = 60 + (potency >= 11 ? 5 : 0) + (potency >= 15 ? 5 : 0);
        const rank = Math.min(5, Math.floor((level - 1) / 10));
        const steps = rank + Math.max(0, potency - 3);
        const crit = Number((rule.baseCritDamage + steps * rule.critPerStep + equipment).toFixed(4));
        const charge = Number((rule.baseCharge + steps * rule.chargePerStep).toFixed(1));
        const bonus = potency >= 1 ? Number((10 + crit / 10).toFixed(5)) : 0;
        return { maxLevel, rank, crit, charge, bonus, multiplier: Number((1 + bonus / 100).toFixed(7)) };
    }

    function tinctCombatStats(base, level, extraLevels, soulPercent) {
        const result = {};
        for (const key of ['physique', 'attack', 'defense']) {
            const attribute = Math.ceil(base[key] * (20 + level + extraLevels) / 20);
            result[key] = Math.ceil(attribute * (100 + soulPercent) / 100);
        }
        return result;
    }

    function updateStarlight(container, context) {
        const values = starlightStats(context.starlight, context.level, context.potency);
        values.maxLevel += context.entry?.limitIncreases?.at(-1)?.additionalMaxLevel ?? 0;
        context.level = Math.min(context.level, values.maxLevel);
        const soul = Number(container.querySelector('[data-scaling-trait="soul"] select')?.value ?? context.soul ?? 0);
        const spirit = Number(container.querySelector('[data-scaling-trait="spirit"] select')?.value ?? context.spirit ?? 0);
        context.soul = soul;
        context.spirit = spirit;
        const extra = context.spiritDeltas[spirit] ?? 0;
        values.soul = soul;
        values.stats = tinctCombatStats(context.baseAttributes, context.level, extra,
            soul * context.starlight.attributePercentPerSoulLevel);
        const slider = container.querySelector('.character-stat-level');
        if (slider) {
            slider.max = values.maxLevel;
            slider.value = context.level;
            container.querySelector('.character-stat-selected-level').max = values.maxLevel;
        }
        return values;
    }

    // Use the selected ascension and potency bonuses only. Equipment and battle
    // states are not part of the character panel. Recompute from the base text.
    function growthAttributes({entry, level, potency}) {
        const attributes = {...entry.configuredNonLevelAttributes};
        const ranks = (entry.ascensions || []).filter(step => level > step.fromMaxLevel);
        for (const step of [...ranks, ...(entry.potencySteps || []).slice(0, potency)]) {
            for (const {attribute, quantity} of step.attributeBonuses || []) {
                attributes[attribute] = Number(((attributes[attribute] || 0) + quantity).toFixed(6));
            }
        }
        return attributes;
    }

    function applyGrowthFormula(text, sourceId, potency, attributes) {
        const {death_resist: resist = 0, blackcoin_upgrade_per: seals = 0,
            ulti_energy_plus_3: energy = 0, crit_damage: criticalDamage = 0} = attributes;
        const scale = (stat, multiplier, all = false) => {
            const pattern = new RegExp('(' + stat + '(?:의)?\\s*)(\\d+(?:\\.\\d+)?)%', all ? 'g' : '');
            text = text.replace(pattern, (_, label, value) =>
                label + Number((Number(value) * multiplier).toFixed(8)) + '%');
        };
        switch (sourceId) {
            case 4361:
                text = text.replace(/(DeathResistanceIconKeywords:죽음 저항>이 )(\d+)%/,
                    (_, label, value) => label + (Number(value) + Math.ceil(resist) * 2) + '%');
                scale('공격력', 1 + Math.ceil(resist) * 0.002);
                break;
            case 4615: // At potency 15 the permanent steal comes before counterattack.
                if (text.includes('%스택의 <RetaliateIconKeywords:')) {
                    text = text.replace(/(공격력의 )([\d.]+)%(?=스택의 <RetaliateIconKeywords:)/,
                        (_, label, rate) => label + Number((rate * (1 + Math.ceil(resist) * 0.002)).toFixed(8)) + '%');
                    break;
                }
                scale('공격력', 1 + Math.ceil(resist) * 0.002);
                break;
            case 4438: case 4703:
                scale('방어력', 1 + resist * 0.0025);
                break;
            case 3971: case 4808:
                scale('공격력', 1 + resist * 0.005);
                break;
            case 83782: case 83784:
                scale('공격력', 1 + resist * 0.002);
                break;
            case 83781: case 83779: case 83780:
                scale('방어력', 1 + resist * 0.0005);
                break;
            case 4365: case 4277:
                scale('체력', 1 + energy * 0.005, true);
                break;
            case 21615:
                scale('공격력', 1 + seals * 0.03);
                break;
            case 4667: {
                // The devour bonus precedes the main shield and poison.
                const end = Math.max(text.indexOf('】'), text.indexOf(']')) + 1;
                const prefix = text.slice(0, end);
                text = text.slice(end);
                scale('방어력', 1 + seals * 0.005);
                scale('공격력', 1 + seals * 0.01);
                text = prefix + text;
                break;
            }
            // The level rows already include the unconditional potency multiplier.
            case 142695:
                if (potency >= 1) scale('방어력', (1.05 + criticalDamage * 0.001) / 1.05);
                break;
            case 131858:
                if (potency >= 1) scale('방어력', (1.05 + seals * 0.0025) / 1.05);
                break;
            case 138810:
                if (potency >= 1) scale('공격력', (1.1 + seals * 0.005) / 1.1);
                break;
            default: return null;
        }
        return text;
    }

    function updateStatScaling(container, context = statContexts.get(container)) {
        if (!context?.entry) return;
        const starlight = context.starlight && updateStarlight(container, context);
        container.querySelectorAll('.character-stat-amount').forEach(node => node.replaceWith(document.createTextNode(node.dataset.statFormula)));
        container.normalize();
        const stats = starlight?.stats ?? context.entry.levels.find(row => row.level === context.level);
        if (!stats) return;
        const output = container.querySelector('.character-stat-selected-level');
        if (output) output.value = context.level;
        const slider = container.querySelector('.character-stat-level');
        if (slider) slider.style.setProperty('--range-fill', `${(context.level - 1) / Math.max(1, (starlight?.maxLevel ?? context.entry.maxLevel) - 1) * 100}%`);
        container.querySelectorAll('.character-trait-card[data-effect-definition]').forEach(scope => {
            const effect = JSON.parse(scope.dataset.effectDefinition);
            const growth = effect.talentAttributeGrowth;
            if (!growth) return;
            const selected = Number(scope.querySelector('select')?.value || effect.levels.at(-1).level);
            if (!selected && effect.inactiveText) return;
            const delta = growth.levelDeltas[selected];
            let text = growth.template.replace('{levelDelta}', delta);
            for (const [key, base] of Object.entries(growth.baseStats)) {
                const from = Math.ceil(base * (20 + context.level) / 20);
                const to = Math.ceil(base * (20 + context.level + delta) / 20);
                text = text.replace(`[Talent_Attr_Lv_${key}]`, to - from);
            }
            scope.querySelector('.character-effect-description').innerHTML = renderRichText(text);
        });
        const attributes = growthAttributes(context);
        container.querySelectorAll('.character-effect-card[data-effect-definition]').forEach(scope => {
            const card = JSON.parse(scope.dataset.effectDefinition);
            if (!card.sourceId || card.variants?.length) return;
            const active = getBreakthroughVariant(card, context.potency);
            const level = scope.querySelector('.character-effect-level-select')?.value || getDefaultLevel(active.levels);
            const base = interpolateEffect(active.effect, active.levels, level);
            const adjusted = applyGrowthFormula(base, card.sourceId, context.potency, attributes);
            if (adjusted === null) return;
            const body = scope.querySelector('.character-effect-description');
            if (body) body.innerHTML = renderRichText(sanitizeDisplayedEffect(adjusted), {plainKeywords: active.plainKeywords});
        });
        const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!node.parentElement.closest('.character-effect-description, .character-effect-rich-text, .character-effect-tooltip-body, .character-effect-tooltip-list, .character-effect-tooltip-box p')) continue;
            if (node.parentElement.closest('.tooltip-trigger, .character-stat-amount')) continue;
            nodes.push(node);
        }
        for (const node of nodes) {
            let displayStats = stats;
            const scope = node.parentElement.closest('[data-effect-definition]');
            const definition = scope ? JSON.parse(scope.dataset.effectDefinition || '{}') : {};
            if (starlight?.soul && definition.soulDamagePerLevel) {
                displayStats = {...stats, attack: stats.attack * (100 + definition.soulDamagePerLevel * starlight.soul) / 100};
            }
            if (starlight?.bonus && context.starlight.shieldSources.includes(definition.sourceId)) {
                // Apply the multiplier to the unrounded skill value, including the overburst.
                displayStats = {...stats, defense: stats.defense * starlight.multiplier};
            }
            if (definition.potencyFixedDamage && context.potency >= 1) {
                const rank = Math.min(5, Math.max(0, Math.ceil(context.level / 10) - 1));
                let recharge = context.entry.configuredNonLevelAttributes?.ulti_energy_plus_3 || 0;
                for (const step of [...(context.entry.ascensions || []).slice(0, rank), ...(context.entry.potencySteps || []).slice(0, context.potency)]) {
                    for (const bonus of step.attributeBonuses || []) if (bonus.attribute === 'ulti_energy_plus_3') recharge += bonus.quantity;
                }
                displayStats = {...stats, attack: stats.attack * (1 + (30 + 2 * recharge) / 100)};
            }
            const precedingText = node.parentElement.matches('.character-combat-amount')
                ? node.parentElement.previousSibling?.textContent || ''
                : '';
            const text = node.textContent;
            const parts = statScaledParts(text, displayStats, definition.sourceParameterStats === true, precedingText);
            if (!parts.length) continue;
            const fragment = document.createDocumentFragment();
            let last = 0;
            for (const part of parts) {
                fragment.append(document.createTextNode(text.slice(last, part.start)));
                const amount = document.createElement('span');
                amount.className = 'character-stat-amount';
                amount.dataset.statFormula = text.slice(part.start, part.index);
                amount.textContent = part.display;
                fragment.append(amount);
                last = part.index;
            }
            fragment.append(document.createTextNode(text.slice(last)));
            node.replaceWith(fragment);
        }
        window.TuluStarChase?.update(container, context);
    }

    function renderStatPotencyBadge(potency) {
        const base = 'images/growth/';
        const diamonds = Array.from({ length: 3 }, (_, index) => `<img class="character-stat-potency-symbol"
            src="${base}UI_Common_Star_Icon_${index < potency ? 6 : 7}.png" alt="" width="80" height="80">`).join('');
        if (potency <= 3) return diamonds;
        const max = potency === 15;
        return `${diamonds}<span class="character-stat-potency-extra">
            <img class="character-stat-potency-backdrop" src="${base}UI_Common_Potency_0${max ? 2 : 1}.png"
                alt="" width="${max ? 100 : 84}" height="${max ? 90 : 72}">
            ${max ? `<img class="character-stat-potency-max" src="${base}UI_Common_Potency_MaxNumber.png" alt="" width="54" height="50">` : `<span>${potency - 3}</span>`}
        </span>`;
    }

    function renderStatControls(entry) {
        if (!entry?.levels?.length) return '';
        const level = Math.min(60, entry.maxLevel);
        return `<div class="character-stat-controls" role="group" aria-label="스킬 수치 계산 조건">
            <div class="character-stat-control character-stat-control--level">
                <label class="character-stat-heading">
                    각성체 레벨
                    <input class="character-stat-number character-stat-selected-level" type="number" inputmode="numeric"
                        min="1" max="${entry.maxLevel}" step="1" value="${level}" aria-label="각성체 레벨 직접 입력">
                </label>
                <input class="character-stat-level character-stat-range" type="range"
                    min="1" max="${entry.maxLevel}" step="1" value="${level}" aria-label="스킬 수치 계산용 각성체 레벨">
            </div>
            <div class="character-stat-control character-stat-control--potency" role="group" aria-label="각성체 돌파 단계">
                <span class="character-stat-heading">돌파</span>
                <div class="character-stat-potency-stepper">
                    <button type="button" data-stat-potency-step="-1" aria-label="돌파 한 단계 내리기" disabled><span aria-hidden="true"></span></button>
                    <span class="character-stat-potency-badge" data-potency="0" aria-hidden="true">${renderStatPotencyBadge(0)}</span>
                    <button type="button" data-stat-potency-step="1" aria-label="돌파 한 단계 올리기"><span aria-hidden="true"></span></button>
                    <output class="character-stat-potency-output">돌파 0단계</output>
                </div>
            </div>
        </div>`;
    }

    function commitStatNumber(input) {
        const slider = input.closest('.character-stat-control').querySelector('.character-stat-range');
        const previous = slider.value;
        if (Number.isFinite(input.valueAsNumber)) slider.value = Math.round(input.valueAsNumber);
        input.value = slider.value;
        if (slider.value !== previous) slider.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function setCharacterPotency(container, stage) {
        const context = statContexts.get(container);
        if (!context) return;
        context.potency = Math.max(0, Math.min(15, Number(stage)));
        const stepper = container.querySelector('.character-stat-potency-stepper');
        if (stepper) {
            const badge = stepper.querySelector('.character-stat-potency-badge');
            const currentButton = document.activeElement;
            const decrease = stepper.querySelector('[data-stat-potency-step="-1"]');
            const increase = stepper.querySelector('[data-stat-potency-step="1"]');
            badge.innerHTML = renderStatPotencyBadge(context.potency);
            badge.dataset.potency = context.potency;
            stepper.querySelector('output').textContent = `돌파 ${context.potency}단계`;
            decrease.disabled = context.potency === 0;
            increase.disabled = context.potency === 15;
            if (currentButton === decrease && decrease.disabled) increase.focus();
            if (currentButton === increase && increase.disabled) decrease.focus();
        }
        container.querySelectorAll('.character-effect-card, .character-effect-variant').forEach(scope => {
            const effect = JSON.parse(scope.dataset.effectDefinition || '{}');
            // Variant cards own their descriptions; preserve independently selected skill levels.
            if (effect.variants?.length) return;
            const displayed = getBreakthroughVariant(effect, context.potency);
            const levels = displayed.levels || [];
            const select = scope.querySelector('.character-effect-level-select');
            const level = select?.value || getDefaultLevel(levels);
            scope.dataset.selectedBreakthrough = String(context.potency);
            scope.querySelectorAll('.character-effect-breakthrough-badge').forEach(button => {
                const active = Number(button.dataset.breakthroughStage) <= context.potency;
                button.classList.toggle('active', active);
                button.setAttribute('aria-pressed', String(active));
            });
            const cost = scope.querySelector('.character-effect-cost');
            if (cost && displayed.cost) cost.innerHTML = renderCostText(displayed.cost);
            if (select) {
                select.innerHTML = levels.map(row => `<option value="${row.level}"${String(row.level) === String(level) ? ' selected' : ''}>Lv.${row.level}</option>`).join('');
                select.dataset.levels = JSON.stringify(levels);
            }
            syncLevelButtons(scope);
            const description = scope.querySelector('.character-effect-description');
            if (description) {
                description.dataset.effectTemplate = displayed.effect;
                description.innerHTML = renderRichText(sanitizeDisplayedEffect(interpolateEffect(displayed.effect, levels, level)), {plainKeywords: displayed.plainKeywords || effect.plainKeywords});
            }
        });
        updateStatScaling(container);
        syncDerivedLevels(container);
    }

    function syncDerivedLevels(container, changedSource) {
        const context = statContexts.get(container);
        if (!context) return;
        const roots = [...container.querySelectorAll('[data-effect-content="skills"] > .character-effect-list > .character-effect-card')]
            .map(scope => ({ scope, effect: JSON.parse(scope.dataset.effectDefinition) }))
            .filter(({ effect }) => effect.type !== '초월 폭발');
        const sharedRule = context.sharedSkillUpgradeLevel;
        const sharedLevels = sharedRule?.sourceIds.map(id => Number(roots.find(({ effect }) => effect.sourceId === id)
            ?.scope.querySelector('.character-effect-level-select')?.value)) || [];
        const sharedLevel = sharedLevels.length && sharedLevels.every(level => level >= 1)
            ? String(1 + Math.floor(sharedLevels.reduce((total, level) => total + level - 1, 0) / sharedRule.upgradesPerLevel))
            : '';
        container.querySelectorAll('.character-effect-card, .character-effect-variant').forEach(scope => {
            const select = scope.querySelector('.character-effect-level-select');
            if (!select) return;
            const definition = JSON.parse(scope.dataset.effectDefinition);
            let level;
            let title;
            if (context.starlight && definition.levelSourceIds?.length > 1) {
                if (definition.levelSourceIds.includes(changedSource?.sourceId)) {
                    const source = roots.find(({ effect }) => effect.sourceId === changedSource.sourceId);
                    select.value = source.scope.querySelector('.character-effect-level-select').value;
                    syncLevelButtons(scope);
                    const variant = getBreakthroughVariant(definition, context.potency);
                    scope.querySelector('.character-effect-description').innerHTML =
                        renderRichText(interpolateEffect(variant.effect, variant.levels, select.value));
                }
                return;
            } else if (sharedRule?.targetIds.includes(definition.sourceId)) {
                level = sharedLevel;
                title = `기본 스킬을 합계 ${sharedRule.upgradesPerLevel}회 강화할 때마다 레벨이 1 오릅니다.`;
            } else {
                const sources = roots.filter(({ scope: root, effect }) => {
                    if (root === scope) return false;
                    if (definition.levelSourceIds?.length) {
                        return definition.levelSourceIds.length === 1 && effect.sourceId === definition.levelSourceIds[0];
                    }
                    if (definition.level_source) return effect.name === definition.level_source;
                    return definition.type === '초월 폭발' && effect.sourceId === definition.sourceId;
                });
                if (sources.length !== 1) return;
                const [source] = sources;
                level = source.scope.querySelector('.character-effect-level-select')?.value;
                title = `${source.effect.name}의 레벨을 따릅니다.`;
            }
            if (!level || ![...select.options].some(option => option.value === level)) return;
            select.value = level;
            select.disabled = true;
            select.title = title;
            syncLevelButtons(scope);
            const effect = getBreakthroughVariant(definition, context.potency);
            const description = scope.querySelector('.character-effect-description');
            description.dataset.effectTemplate = effect.effect;
            description.innerHTML = renderRichText(sanitizeDisplayedEffect(interpolateEffect(effect.effect, effect.levels, level)), {plainKeywords: effect.plainKeywords});
        });
        updateStatScaling(container);
    }

    function renderLevelSelect(levels, selectedLevel = getDefaultLevel(levels), label = '스킬 레벨 선택') {
        if (!levels?.length) return '';

        const options = levels.map(level => `
            <option value="${level.level}"${String(level.level) === String(selectedLevel) ? ' selected' : ''}>${level.inactive ? '미적용' : 'Lv.' + level.level}</option>
        `).join('');
        const levelsJson = escapeHtml(JSON.stringify(levels));

        if (label === '스킬 레벨 선택') {
            return `<span class="character-effect-level-control">
                <select class="character-effect-level-select" data-levels="${levelsJson}" hidden tabindex="-1" aria-hidden="true">${options}</select>
                <span class="character-effect-level-buttons" role="group" aria-label="스킬 레벨">
                    ${levels.map(row => `<button type="button" class="character-effect-level-button${String(row.level) === String(selectedLevel) ? ' active' : ''}" data-skill-level="${row.level}" aria-label="스킬 레벨 ${row.level}" aria-pressed="${String(row.level) === String(selectedLevel)}">${row.level}</button>`).join('')}
                </span></span>`;
        }

        return `
            <select class="character-effect-level-select" aria-label="${escapeHtml(label)}" data-levels="${levelsJson}">
                ${options}
            </select>
        `;
    }

    function syncLevelButtons(scope) {
        const select = scope.querySelector('.character-effect-level-select');
        if (!select) return;
        scope.querySelectorAll('[data-skill-level]').forEach(button => {
            const active = String(button.dataset.skillLevel) === select.value;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
            button.disabled = select.disabled;
            button.title = select.title || '';
        });
    }

    function splitCompoundValue(value) {
        return String(value || '').split('/').map(part => part.trim()).filter(Boolean);
    }

    function replaceCompoundPlaceholders(text, entries, star) {
        const pattern = star
            ? /\*l%?\s*\/\s*\*m%?\s*\/\s*\*n%?/g
            : /(?<!\*)\bl%?\s*\/\s*m%?\s*\/\s*n%?/g;

        return text.replace(pattern, match => {
            const index = entries.findIndex(entry => {
                const keyMatches = star ? entry.key.startsWith('*') : !entry.key.startsWith('*');
                return keyMatches && String(entry.value || '').includes('/');
            });
            if (index < 0) return match;

            const [entry] = entries.splice(index, 1);
            const parts = splitCompoundValue(entry.value);
            return parts.length === 3 ? parts.join('/') : entry.value;
        });
    }

    function interpolateEffect(effect, levels, selectedLevel) {
        if (!levels?.length) return effect;

        const level = levels.find(item => String(item.level) === String(selectedLevel)) || levels[levels.length - 1];
        if (typeof level.description === 'string') return level.description;
        const entries = Object.entries(level)
            .filter(([key]) => (
                key !== 'level' &&
                !/(?:돌파\s*\d+|\d+\s*돌파)/.test(key)
            ))
            .map(([key, value]) => ({ key, value: String(value) }));
        let nextIndex = 0;
        let text = String(effect || '');

        text = text.replace(/\{([A-Za-z][A-Za-z0-9_]*)\}/g, (match, key) =>
            Object.hasOwn(level, key) ? String(level[key]) : match);

        text = replaceCompoundPlaceholders(text, entries, true);
        text = replaceCompoundPlaceholders(text, entries, false);

        text = text.replace(/\*n%?|(?<!\*)\b[lmn]%?/g, match => {
            const entry = entries[nextIndex];
            if (!entry) return match;
            nextIndex += 1;
            return entry.value;
        });

        return text;
    }

    function sanitizeDisplayedEffect(text) {
        return String(text || '')
            .replace(/\s*[\(\{]\s*돌파\s*\d+\s*\|[^)\}]*[\)\}]\s*/g, ' ')
            .replace(/\(\s*효과는 기본 ['"]?타격['"]?의 레벨에 따라 증가한다\.?\s*\)/g, '')
            .replace(
                /기본 '타격' 사용 시 공격력 n% 반격 을 획득한다\./g,
                "기본 '타격' 사용 시 공격력의 15 ~ 30%에 해당하는 반격을 획득한다."
            )
            .replace(/[^\S\r\n]+/g, ' ')
            .replace(/ *\n */g, '\n')
            .replace(/\s+([,.])/g, '$1')
            .trim();
    }

    function renderEffectBody(effect, selectedBreakthrough = 0, selectedLevel) {
        const displayedEffect = getBreakthroughVariant(effect, selectedBreakthrough);
        const levels = displayedEffect.levels || effect.levels;
        const defaultLevel = selectedLevel ?? getDefaultLevel(levels);
        const interpolatedEffect = sanitizeDisplayedEffect(
            interpolateEffect(displayedEffect.effect, levels, defaultLevel)
        );

        return `
            <div class="character-effect-description" data-effect-template="${escapeHtml(displayedEffect.effect)}">${renderRichText(interpolatedEffect, {
                plainKeywords: displayedEffect.plainKeywords || effect.plainKeywords
            })}</div>
        `;
    }

    function renderBreakthroughBadges(effect, selectedBreakthrough = 0) {
        return (effect.breakthroughs || []).map(variant => `
            <button type="button" class="character-effect-breakthrough-badge${Number(variant.stage) <= Number(selectedBreakthrough) ? ' active' : ''}"
                data-breakthrough-stage="${escapeHtml(variant.stage)}" aria-pressed="${Number(variant.stage) <= Number(selectedBreakthrough)}"
                aria-label="${escapeHtml(variant.label || `${variant.stage}돌`)} 효과 보기">${escapeHtml(variant.label || `${variant.stage}돌`)}</button>
        `).join('');
    }

    function renderHeaderControls(effect, selectedBreakthrough = 0) {
        const displayedEffect = getBreakthroughVariant(effect, selectedBreakthrough);
        return `
            <span class="character-effect-header-controls">
                ${renderBreakthroughBadges(effect, selectedBreakthrough)}
                ${renderCost(displayedEffect.cost)}
                ${renderLevelSelect(displayedEffect.levels || effect.levels)}
            </span>
        `;
    }

    function renderSkill(skill, index, selectedBreakthrough = 0) {
        let body;
        if (skill.variants?.length) {
            body = `
                <div class="character-effect-variants">
                    ${skill.variants.map(variant => `
                        <section class="character-effect-variant" data-selected-breakthrough="${selectedBreakthrough}"
                            data-effect-definition="${escapeHtml(JSON.stringify(variant))}">
                            <div class="character-effect-variant-header">
                                ${variant.condition ? `<span class="character-effect-condition">${escapeHtml(variant.condition)}</span>` : ''}
                                <strong>${escapeHtml(variant.name)}</strong>
                                ${renderHeaderControls(variant, selectedBreakthrough)}
                            </div>
                            ${renderEffectBody(variant, selectedBreakthrough)}
                        </section>
                    `).join('')}
                </div>
            `;
        } else {
            body = renderEffectBody(skill, selectedBreakthrough);
        }

        return `
            <details class="character-effect-card site-disclosure" data-effect-name="${escapeHtml(skill.name)}"
                data-selected-breakthrough="${selectedBreakthrough}" data-effect-definition="${escapeHtml(JSON.stringify(skill))}" open>
                <summary>
                    <span class="character-effect-type">${escapeHtml(skill.type)}</span>
                    <strong>${escapeHtml(skill.name)}</strong>
                    ${skill.triggerLabel ? `<span class="character-effect-trigger">${escapeHtml(skill.triggerLabel)}</span>` : ''}
                    ${renderHeaderControls(skill, selectedBreakthrough)}
                </summary>
                <div class="character-effect-body">${body}</div>
            </details>
        `;
    }

    function renderEmpty(message) {
        return `<div class="character-effects-empty">${escapeHtml(message)}</div>`;
    }

    function renderEnlighten(items, skills) {
        if (!items.length && !skills.length) {
            return renderEmpty('등록된 계령 정보가 없습니다.');
        }

        return `
            ${items.length ? `
                <section class="character-enlighten-section">
                    <div class="character-breakthrough-list">
                        ${items.map((item, index) => `
                            <article class="character-breakthrough-card">
                                <span class="character-breakthrough-step">계령 ${index + 1}</span>
                                <h3>${escapeHtml(item.name)}</h3>
                                <div class="character-effect-rich-text">${renderRichText(sanitizeDisplayedEffect(
                                    interpolateEffect(item.effect, item.levels, getDefaultLevel(item.levels))
                                ), { plainKeywords: item.plainKeywords })}</div>
                            </article>
                        `).join('')}
                    </div>
                </section>
            ` : ''}
            ${skills.length ? `
                <section class="character-enlighten-section">
                    <div class="character-effect-list">
                        ${skills.map((skill, index) => renderSkill(skill, index)).join('')}
                    </div>
                </section>
            ` : ''}
        `;
    }

    function renderTraits(items) {
        if (!items.length) return renderEmpty('등록된 특성 정보가 없습니다.');

        return `
            <div class="character-trait-list">
                ${items.map(item => `
                    <article class="character-trait-card" data-effect-definition="${escapeHtml(JSON.stringify(item))}"${item.scalingTrait ? ` data-scaling-trait="${escapeHtml(item.scalingTrait)}"` : ''}>
                        ${!item.levels?.length && item.level_range ? `<span class="character-trait-level">${escapeHtml(item.level_range)}</span>` : ''}
                        <div class="character-trait-heading">
                            <h3>${escapeHtml(item.name)}</h3>
                            ${renderLevelSelect(item.levels, item.inactiveText ? 0 : getDefaultLevel(item.levels), `${item.name} 특성 레벨 선택`)}
                        </div>
                        <div class="character-effect-rich-text character-effect-description" data-effect-template="${escapeHtml(item.effect)}">${renderRichText(sanitizeDisplayedEffect(
                            interpolateEffect(item.effect, item.levels, item.inactiveText ? 0 : getDefaultLevel(item.levels))
                        ), { plainKeywords: item.plainKeywords })}</div>

                    </article>
                `).join('')}
            </div>
        `;
    }

    function renderDimensionalImage(item, characterName) {
        if (!item) return renderEmpty('등록된 차원영상 정보가 없습니다.');
        const iconName = /^Icon\/Relic\/(Icon_Creation_Unique_[a-z0-9]+)\.png$/i.exec(item.sourceIcon || '')?.[1];
        const image = item.image || (iconName && `images/client_art/dimension/${iconName.toLowerCase()}.webp`);
        const levels = item.researchLevels || [];
        const selectedLevel = window.ResearchDepth?.selectedLevel() || 81;
        const selected = levels.find(row => row.level === selectedLevel);
        return `
            <article class="character-dimensional-card"${levels.length ? ` data-research-levels="${escapeHtml(JSON.stringify(levels))}"` : ''}>
                <div class="character-dimensional-heading">
                    ${image ? `<img src="${escapeHtml(image)}" alt="" width="64" height="64" loading="lazy" decoding="async">` : ''}
                    <h3>${escapeHtml(item.name || `차원 영상: ${characterName}`)}</h3>
                </div>
                ${levels.length ? `<div class="character-stat-controls character-dimensional-research">
                    <label class="character-stat-heading">금기 학식 등급 <output>${selectedLevel}</output></label>
                    <input class="character-stat-range character-dimension-research-level" type="range" min="1" max="100" step="1" value="${selectedLevel}" style="--range-fill:${(selectedLevel - 1) / 99 * 100}%" aria-label="차원영상 금기 학식 등급">
                </div>` : ''}
                <div class="character-effect-rich-text">${renderRichText(sanitizeDisplayedEffect(selected?.description || item.effect))}</div>
            </article>
        `;
    }

    function setupTooltips(container) {
        if (container.dataset.tooltipEventsBound === 'true') return;
        container.dataset.tooltipEventsBound = 'true';

        const dialogHost = container.matches('dialog') ? container : container.closest('dialog');
        const tooltipHost = dialogHost || document.body;
        let tooltipBox = dialogHost
            ? tooltipHost.querySelector(':scope > .character-effect-tooltip-box')
            : document.getElementById('character-effect-tooltip-box');
        if (!tooltipBox) {
            tooltipBox = document.createElement('div');
            tooltipBox.id = dialogHost
                ? `character-effect-tooltip-box-${dialogHost.id || 'dialog'}`
                : 'character-effect-tooltip-box';
            tooltipBox.className = 'character-effect-tooltip-box';
            tooltipBox.setAttribute('role', 'tooltip');
            tooltipHost.appendChild(tooltipBox);
        }
        let tooltipPinned = false;
        let tooltipPath = [], tooltipAnchor = null, activeKeyword = null;

        function appendStateText(element, text) {
            for (const part of text.split(/(공허화|응결)/)) {
                const color = tooltipDictionary[part]?.color;
                if (!color) {
                    element.append(part);
                    continue;
                }
                const name = document.createElement('strong');
                name.style.color = color;
                name.textContent = part;
                element.append(name);
            }
        }

        function showTooltip(trigger, pinned = false, back = false) {
            const tooltip = tooltipDictionary[trigger.dataset.keyword];
            if (!tooltip) return;
            const nested = !back && tooltipBox.contains(trigger);
            if (!back) {
                if (nested && activeKeyword) tooltipPath.push(activeKeyword);
                else { tooltipPath = []; tooltipAnchor = trigger; }
            }
            const rect = (tooltipAnchor || trigger).getBoundingClientRect();
            activeKeyword = trigger.dataset.keyword;
            tooltipBox.navigateTooltip = (target, previous = false) => showTooltip(target, true, previous);
            tooltipBox.previousTooltip = () => {
                const keyword = tooltipPath.pop();
                if (!keyword || !tooltipAnchor) return;
                showTooltip({ dataset: { keyword } }, true, true);
                tooltipBox.querySelector('button, .tooltip-trigger')?.focus({ preventScroll: true });
            };

            tooltipPinned = pinned;
            tooltipBox.setAttribute('role', tooltipPath.length || (pinned && tooltip.richDescription) ? 'dialog' : 'tooltip');
            if (typeof tooltip === 'object' && tooltip.name) tooltipBox.setAttribute('aria-label', tooltip.name);
            else tooltipBox.removeAttribute('aria-label');
            tooltipBox.replaceChildren();
            if (tooltipPath.length) {
                const previous = document.createElement('button');
                previous.type = 'button';
                previous.className = 'back-button character-effect-tooltip-back';
                previous.dataset.tooltipBack = 'true';
                previous.textContent = '← ' + (tooltipDictionary[tooltipPath.at(-1)]?.name || '이전 설명');
                tooltipBox.appendChild(previous);
            }
            const description = typeof tooltip === 'object' ? tooltip.description : tooltip;
            const lines = String(description).split('\n');
            const hasListItems = lines.some(line => /^\s*-\s+/.test(line));

            if (typeof tooltip === 'object' && tooltip.name && tooltip.category) {
                const heading = document.createElement('div');
                heading.className = 'character-effect-tooltip-heading';
                if (tooltip.icon) {
                    const icon = document.createElement('img');
                    icon.className = 'character-effect-tooltip-icon';
                    icon.src = tooltip.icon;
                    icon.alt = '';
                    icon.setAttribute('aria-hidden', 'true');
                    heading.appendChild(icon);
                }
                const identity = document.createElement('div');
                identity.className = 'character-effect-tooltip-identity';
                const category = document.createElement('span');
                category.className = 'character-effect-tooltip-category';
                category.textContent = tooltip.category;
                const title = document.createElement('strong');
                title.className = 'character-effect-tooltip-title';
                title.textContent = tooltip.name;
                const displayColor = window.DzoneRichText?.readableColor?.(tooltip.color) || (/^#[a-f\d]{6}$/i.test(tooltip.color) ? tooltip.color : null);
                if (displayColor) title.style.color = displayColor;
                identity.append(category, title);
                heading.appendChild(identity);
                if (tooltip.cost !== undefined && tooltip.cost !== null && String(tooltip.cost).trim()) {
                    const cost = document.createElement('span');
                    cost.className = 'character-effect-tooltip-cost';
                    cost.textContent = `산출력 ${tooltip.cost}`;
                    heading.appendChild(cost);
                }
                tooltipBox.appendChild(heading);

                const body = tooltip.clientTag ? String(description)
                    : String(description).split(/\n{2,}/).slice(1).join('\n\n').trim();
                if (body) {
                    const bodyElement = document.createElement('p');
                    bodyElement.className = 'character-effect-tooltip-body';
                    if (typeof tooltip.richDescription === 'string' && window.DzoneRichText) bodyElement.innerHTML = window.DzoneRichText.render(tooltip.richDescription, tooltipDictionary);
                    else if (tooltip.clientTag) bodyElement.innerHTML = renderRichText(body);
                    else if (tooltip.category === '신기루') appendStateText(bodyElement, body);
                    else bodyElement.textContent = body;
                    tooltipBox.appendChild(bodyElement);
                }
                for (const state of tooltip.states || []) {
                    const row = document.createElement('p');
                    const icon = document.createElement('img');
                    icon.className = 'keyword-icon';
                    icon.src = state.icon;
                    icon.alt = '';
                    const label = document.createElement('strong');
                    label.textContent = state.name;
                    if (state.color) label.style.color = state.color;
                    row.append(icon, label, ' ');
                    appendStateText(row, state.description);
                    tooltipBox.appendChild(row);
                }
                if (tooltip.contextNote) {
                    const context = document.createElement('p');
                    context.className = 'character-effect-tooltip-context';
                    context.textContent = tooltip.contextNote;
                    tooltipBox.appendChild(context);
                }
            } else if (hasListItems) {
                const list = document.createElement('ul');
                list.className = 'character-effect-tooltip-list';
                let parentItem = null;

                lines.forEach(line => {
                    const itemMatch = line.match(/^(\s*)-\s+(.+)$/);
                    if (!itemMatch) return;

                    const [, indentation, content] = itemMatch;
                    const item = document.createElement('li');
                    item.textContent = content;

                    if (indentation.length && parentItem) {
                        let nestedList = parentItem.querySelector(':scope > ul');
                        if (!nestedList) {
                            nestedList = document.createElement('ul');
                            parentItem.appendChild(nestedList);
                        }
                        nestedList.appendChild(item);
                    } else {
                        list.appendChild(item);
                        parentItem = item;
                    }
                });

                tooltipBox.appendChild(list);
            } else {
                String(description).split(/\n{2,}/).forEach(paragraph => {
                    const paragraphElement = document.createElement('p');
                    paragraphElement.textContent = paragraph;
                    tooltipBox.appendChild(paragraphElement);
                });
            }
            updateStatScaling(tooltipBox, statContexts.get(container));
            tooltipBox.classList.add('visible');

            const margin = 10;
            const gap = 7;
            const belowSpace = window.innerHeight - rect.bottom - gap - margin;
            const aboveSpace = rect.top - gap - margin;
            // Keep tooltips below their trigger whenever there is a usable reading area.
            const placeBelow = belowSpace >= 180 || belowSpace >= aboveSpace;
            const availableHeight = placeBelow ? belowSpace : aboveSpace;
            tooltipBox.style.maxHeight = `${Math.max(0, availableHeight)}px`;

            const boxRect = tooltipBox.getBoundingClientRect();
            const left = Math.min(
                window.innerWidth - boxRect.width / 2 - margin,
                Math.max(boxRect.width / 2 + margin, rect.left + rect.width / 2)
            );
            const preferredTop = placeBelow
                ? rect.bottom + gap
                : rect.top - boxRect.height - gap;
            const top = Math.min(
                window.innerHeight - boxRect.height - margin,
                Math.max(margin, preferredTop)
            );

            tooltipBox.style.left = `${left}px`;
            tooltipBox.style.top = `${top}px`;
            if (nested) tooltipBox.querySelector('button, .tooltip-trigger')?.focus({ preventScroll: true });
        }

        function hideTooltip(force = false, restoreFocus = false) {
            if (tooltipPinned && !force) return;
            tooltipPinned = false;
            if (restoreFocus && tooltipBox.contains(document.activeElement)) tooltipAnchor?.focus({ preventScroll: true });
            tooltipBox.classList.remove('visible');
        }

        container.addEventListener('mouseover', event => {
            if (!window.matchMedia('(hover: hover)').matches) return;
            if (tooltipPinned) return;
            const trigger = event.target.closest('.tooltip-trigger');
            if (trigger && container.contains(trigger)) showTooltip(trigger);
        });
        container.addEventListener('mouseout', event => {
            if (!window.matchMedia('(hover: hover)').matches) return;
            if (
                event.target.closest('.tooltip-trigger') &&
                !tooltipBox.contains(event.relatedTarget)
            ) {
                hideTooltip();
            }
        });
        container.addEventListener('focusin', event => {
            const trigger = event.target.closest('.tooltip-trigger');
            if (trigger && container.contains(trigger)) showTooltip(trigger);
        });
        container.addEventListener('focusout', event => {
            if (
                event.target.closest('.tooltip-trigger') &&
                !tooltipBox.contains(event.relatedTarget)
            ) {
                hideTooltip();
            }
        });
        container.addEventListener('keydown', event => {
            const trigger = event.target.closest('.tooltip-trigger');
            if (trigger && container.contains(trigger) && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                showTooltip(trigger, true);
                if (tooltipDictionary[trigger.dataset.keyword]?.richDescription) tooltipBox.querySelector('.tooltip-trigger')?.focus({ preventScroll: true });
            }
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') hideTooltip(true, true);
        });
        container.addEventListener('click', event => {
            const levelButton = event.target.closest('[data-skill-level]');
            if (levelButton && container.contains(levelButton)) {
                event.preventDefault();
                event.stopPropagation();
                if (levelButton.disabled) return;
                const scope = levelButton.closest('.character-effect-variant, .character-effect-card');
                const select = scope?.querySelector('.character-effect-level-select');
                if (select) {
                    select.value = levelButton.dataset.skillLevel;
                    select.dispatchEvent(new Event('change', {bubbles:true}));
                    syncLevelButtons(scope);
                }
                return;
            }
            const trigger = event.target.closest('.tooltip-trigger');
            if (trigger && container.contains(trigger)) {
                event.stopPropagation();
                showTooltip(trigger, true);
            } else {
                hideTooltip(true);
            }
        });
        document.addEventListener('click', event => {
            if (
                event.target.closest('.tooltip-trigger') ||
                tooltipBox.contains(event.target)
            ) {
                return;
            }
            hideTooltip(true);
        });
        if (tooltipBox.dataset.nestedTooltipEventsBound !== 'true') {
            tooltipBox.dataset.nestedTooltipEventsBound = 'true';
            const navigate = event => {
                const previous = event.target.closest('[data-tooltip-back]');
                const trigger = event.target.closest('.tooltip-trigger');
                if (!previous && !trigger) return;
                event.preventDefault();
                if (previous) tooltipBox.previousTooltip?.();
                else tooltipBox.navigateTooltip?.(trigger);
            };
            tooltipBox.addEventListener('click', event => { event.stopPropagation(); navigate(event); });
            tooltipBox.addEventListener('keydown', event => {
                if (event.target.closest('.tooltip-trigger') && (event.key === 'Enter' || event.key === ' ')) navigate(event);
            });
        }
        tooltipBox.addEventListener('mouseleave', () => hideTooltip());
        container.addEventListener('scroll', () => hideTooltip(), { capture: true, passive: true });
        dialogHost?.addEventListener('close', () => hideTooltip(true));
        window.addEventListener('resize', () => hideTooltip(true));
        window.addEventListener('scroll', () => hideTooltip(), { passive: true });
    }

    function bindEvents(container) {
        if (container.dataset.characterEffectEventsBound === 'true') return;
        container.dataset.characterEffectEventsBound = 'true';

        container.addEventListener('click', event => {
            const potencyStep = event.target.closest('[data-stat-potency-step]');
            if (potencyStep) {
                const context = statContexts.get(container);
                if (context) setCharacterPotency(container, context.potency + Number(potencyStep.dataset.statPotencyStep));
                return;
            }
            const breakthroughButton = event.target.closest('[data-breakthrough-stage]');
            if (breakthroughButton && container.contains(breakthroughButton)) {
                event.preventDefault();
                event.stopPropagation();
                const clickedStage = Number(breakthroughButton.dataset.breakthroughStage);
                const scope = breakthroughButton.closest('.character-effect-variant, .character-effect-card');
                if (!scope) return;
                const effect = JSON.parse(scope.dataset.effectDefinition || '{}');
                const currentStage = Number(scope.dataset.selectedBreakthrough || 0);
                const nextStage = currentStage === clickedStage ? 0 : clickedStage;
                if (statContexts.get(container)?.entry) {
                    setCharacterPotency(container, nextStage);
                    return;
                }
                const displayedEffect = getBreakthroughVariant(effect, nextStage);
                const levels = displayedEffect.levels || effect.levels || [];
                const levelSelect = scope.querySelector('.character-effect-level-select');
                const requestedLevel = levelSelect?.value || getDefaultLevel(levels);
                const selectedLevel = levels.some(level => String(level.level) === String(requestedLevel))
                    ? requestedLevel
                    : getDefaultLevel(levels);
                const description = scope.querySelector('.character-effect-description');

                scope.dataset.selectedBreakthrough = String(nextStage);
                const cost = scope.querySelector('.character-effect-cost');
                if (cost && displayedEffect.cost) {
                    cost.innerHTML = renderCostText(displayedEffect.cost);
                }
                scope.querySelectorAll('.character-effect-breakthrough-badge').forEach(button => {
                    const active = Number(button.dataset.breakthroughStage) <= nextStage;
                    button.classList.toggle('active', active);
                    button.setAttribute('aria-pressed', String(active));
                });
                if (levelSelect) {
                    levelSelect.innerHTML = levels.map(level => `
                        <option value="${escapeHtml(level.level)}"${String(level.level) === String(selectedLevel) ? ' selected' : ''}>Lv.${escapeHtml(level.level)}</option>
                    `).join('');
                    levelSelect.dataset.levels = JSON.stringify(levels);
                }
                syncLevelButtons(scope);
                if (description) {
                    description.dataset.effectTemplate = displayedEffect.effect;
                    description.innerHTML = renderRichText(sanitizeDisplayedEffect(
                        interpolateEffect(displayedEffect.effect, levels, selectedLevel)
                    ), {
                        plainKeywords: displayedEffect.plainKeywords || effect.plainKeywords
                    });
                }
                updateStatScaling(container);
                return;
            }

            const button = event.target.closest('[data-effect-panel]');
            if (!button || !container.contains(button)) return;
            const target = button.dataset.effectPanel;
            container.querySelectorAll('[data-effect-panel]').forEach(item => {
                const active = item === button;
                item.classList.toggle('active', active);
                item.setAttribute('aria-selected', String(active));
            });
            container.querySelectorAll('[data-effect-content]').forEach(panel => {
                panel.classList.toggle('active', panel.dataset.effectContent === target);
            });
        });

        container.addEventListener('input', event => {
            if (event.target.matches('.character-dimension-research-level')) {
                const card = event.target.closest('[data-research-levels]');
                const level = Number(event.target.value);
                const row = JSON.parse(card.dataset.researchLevels).find(row => row.level === level);
                if (!row) return;
                window.ResearchDepth?.selectLevel(level);
                event.target.style.setProperty('--range-fill', `${(level - 1) / 99 * 100}%`);
                card.querySelector('output').value = String(level);
                card.querySelector('.character-effect-rich-text').innerHTML = renderRichText(sanitizeDisplayedEffect(row.description));
                updateStatScaling(container);
                return;
            }
            if (!event.target.matches('.character-stat-level') || !event.target.validity.valid) return;
            const context = statContexts.get(container);
            if (!context) return;
            context.level = Number(event.target.value);
            updateStatScaling(container);
        });
        container.addEventListener('keydown', event => {
            if (event.key !== 'Enter' || !event.target.matches('.character-stat-number')) return;
            event.preventDefault();
            commitStatNumber(event.target);
        });
        container.addEventListener('change', event => {
            if (event.target.matches('.character-stat-number')) {
                commitStatNumber(event.target);
                return;
            }
            if (!event.target.matches('.character-effect-level-select')) return;
            const scope = event.target.closest('.character-effect-variant, .character-effect-card, .character-trait-card');
            if (!scope) return;

            const description = scope.querySelector('.character-effect-description');
            if (description) {
                const levels = JSON.parse(event.target.dataset.levels || '[]');
                const effect = JSON.parse(scope.dataset.effectDefinition || '{}');
                description.innerHTML = renderRichText(interpolateEffect(
                    description.dataset.effectTemplate,
                    levels,
                    event.target.value
                ), {
                    plainKeywords: effect.plainKeywords
                });
                updateStatScaling(container);
                syncDerivedLevels(container, effect);
            }
        });

        container.addEventListener('click', event => {
            if (event.target.closest('.character-effect-level-select')) {
                event.stopPropagation();
            }
        });
    }

    function classifyCharacterEffects(character) {
        const allSkills = character.skills || [];
        const enlightenTypes = new Set(['초월 폭발', '최종 법칙']);
        const enlightenOrder = new Map([
            ['초월 폭발', 0],
            ['최종 법칙', 1]
        ]);
        const storedEnlighten = character.enlighten || character.breakthroughs || [];
        const enlighten = storedEnlighten.filter(item => !enlightenTypes.has(item.type));
        const enlightenSkills = [
            ...allSkills.filter(skill => enlightenTypes.has(skill.type)),
            ...storedEnlighten.filter(item => enlightenTypes.has(item.type))
        ]
            .sort((left, right) => enlightenOrder.get(left.type) - enlightenOrder.get(right.type));
        const skills = [
            ...allSkills.filter(skill => !enlightenTypes.has(skill.type)),
            ...enlightenSkills.filter(skill => skill.type === '초월 폭발')
        ];

        return { skills, enlighten, enlightenSkills };
    }

    // 승급 재료표가 없는 각성체도 원본 기본치로 스킬 계산을 제공한다.
    function baseStatGrowth(base) {
        if (!base) return undefined;
        const maxLevel = 90;
        const levels = Array.from({ length: maxLevel }, (_, index) => {
            const level = index + 1;
            const scale = value => Math.ceil(value * (20 + level) / 20);
            return { level, physique: scale(base.physique), attack: scale(base.attack), defense: scale(base.defense) };
        });
        return { maxLevel, levels };
    }

    // Keep the client string intact. Only bind its numbered arguments for the selected row.
    function originalDescription(record, index = 0) {
        const at = value => Array.isArray(value) ? value[index] : value;
        const args = at(record.args);
        return at(record.text).replace(/\[(?:\w+:)?(?:State)?Arg(\d+)\]/g, (_, n) => args[n]);
    }

    function localizeCharacter(character) {
        const potency = new Map([1, 2, 3, 7, 15].map((stage, i) =>
            [stage, character.enlighten?.[i]?.originalKo?.[0]]));
        function project(item) {
            if (item.variants) return {...item, variants: item.variants.map(project)};
            if (!item.originalKo) return item;
            const { originalKo, ...card } = item;
            const suffix = card.sourceId === 160031 ? '보존' : card.cardSuffix;
            delete card.cardSuffix;
            if (card.inactiveText) card.inactiveText = '미적용';
            const extras = [];
            function fields(stage, rows) {
                const record = originalKo[stage];
                const describe = i => [originalDescription(record, i), suffix, ...extras].filter(Boolean).join('\n');
                const levels = rows?.map((row, i) => ({...row, description: describe(i)}));
                return {effect: levels?.at(-1)?.description ?? describe(0), ...(levels ? {levels} : {})};
            }
            let previous = originalKo[0];
            const base = fields(0, item.levels);
            if (item.breakthroughs) card.breakthroughs = item.breakthroughs.map(({append, stage, ...variant}) => {
                const record = originalKo[stage];
                if (!record) return {stage, ...variant};
                if (append && previous.key === record.key && potency.get(stage) && stage !== 7) {
                    extras.push(originalDescription(potency.get(stage)));
                }
                previous = record;
                return {stage, ...variant, ...fields(stage, getBreakthroughVariant(item, stage).levels)};
            });
            return {...card, ...base};
        }
        const result = {...character};
        for (const section of ['skills', 'derivedCards', 'enlighten', 'traits']) {
            if (character[section]) result[section] = character[section].map(project);
        }
        return result;
    }

    function render(container, character, characterName, tooltips = {}, options = {}) {
        if (!container) return;
        window.TuluStarChase?.reset(container);
        tooltipDictionary = tooltips;
        if (!character) {
            container.innerHTML = renderEmpty('등록된 캐릭터 정보가 없습니다.');
            return;
        }

        character = localizeCharacter(character);
        const entry = options.growth ?? baseStatGrowth(character.baseAttributes);
        const sharedSkillUpgradeLevel = character.sharedSkillUpgradeLevel;
        statContexts.set(container, {
            entry, level: Math.min(60, entry?.maxLevel || 60), potency: 0, sharedSkillUpgradeLevel,
            starlight: character.starlight, baseAttributes: character.baseAttributes,
            spiritDeltas: character.traits?.find(t => t.scalingTrait === 'spirit')?.talentAttributeGrowth?.levelDeltas ?? {}
        });
        const { skills, enlighten, enlightenSkills } = classifyCharacterEffects(character);
        const traits = (character.traits || []).map(item => item.inactiveText
            ? {...item, levels: [{level: 0, inactive: true, description: item.inactiveText}, ...item.levels]}
            : item);
        const derivedCards = (character.derivedCards || []).filter(card => !card.automatic);

        container.innerHTML = `
            <div class="character-effects-switch" role="tablist" aria-label="스킬, 계령, 특성, 차원영상">
                <button type="button" class="active" data-effect-panel="skills" role="tab" aria-selected="true">스킬</button>
                <button type="button" data-effect-panel="enlighten" role="tab" aria-selected="false">계령</button>
                <button type="button" data-effect-panel="traits" role="tab" aria-selected="false">특성</button>
                <button type="button" data-effect-panel="dimensional-image" role="tab" aria-selected="false">차원영상</button>
            </div>
            <div class="character-effect-panel active" data-effect-content="skills" role="tabpanel">
                ${renderStatControls(entry)}
                ${skills.length ? `
                    <div class="character-effect-list">
                        ${skills.map((skill, index) => renderSkill(skill, index)).join('')}
                    </div>
                ` : renderEmpty('등록된 스킬 정보가 없습니다.')}
                ${derivedCards.length ? `
                    <section class="character-derived-section">
                        <h3>파생 카드</h3>
                        <div class="character-effect-list">
                            ${derivedCards.map((card, index) => renderSkill(card, index)).join('')}
                        </div>
                    </section>
                ` : ''}
            </div>
            <div class="character-effect-panel" data-effect-content="enlighten" role="tabpanel">
                ${renderEnlighten(enlighten, enlightenSkills)}
            </div>
            <div class="character-effect-panel" data-effect-content="traits" role="tabpanel">
                ${renderTraits(traits)}
            </div>
            <div class="character-effect-panel" data-effect-content="dimensional-image" role="tabpanel">
                ${renderDimensionalImage(character.dimensionalImage, characterName)}
            </div>
        `;

        updateStatScaling(container);
        syncDerivedLevels(container);
        bindEvents(container);
        setupTooltips(container);
        if (character.starChase) window.TuluStarChase?.mount(container, statContexts.get(container), character.starChase, renderRichText);
    }

    if (typeof window === "undefined") {
        module.exports = {localizeCharacter};
        return;
    }
    window.CharacterEffects = {
        configureTooltips(tooltips = {}) {
            tooltipDictionary = tooltips;
        },
        renderRichText(value, tooltips, options = {}) {
            if (tooltips) tooltipDictionary = tooltips;
            return renderRichText(value, {preservePointUnit: false, ...options});
        },
        renderKeyword: renderKeywordTrigger,
        setupTooltips,
        localizeCharacter,
        classifyCharacterEffects,
        getBreakthroughVariant,
        interpolateEffect,
        baseStatGrowth,
        statScaledParts,
        growthAttributes,
        applyGrowthFormula,
        starlightStats,
        tinctCombatStats,
        sanitizeDisplayedEffect,
        renderBreakthroughBadges,
        renderEffectBody,
        render
    };
})();
