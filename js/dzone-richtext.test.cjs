const test = require('node:test');
const assert = require('node:assert/strict');
const { render } = require('./dzone-richtext.js');
const key = 'kw_0123456789abcdef';

test('수치 단위 포인트를 pt로 통일하면서 색상과 키워드 참조를 보존한다',()=>{
 const glossary={[key]:{name:'힘'}};
 assert.equal(render('체크포인트 132포인트',glossary),'체크포인트 132pt');
 assert.equal(render('약점 · 64점 힘 · 3.5점 피해',glossary),'약점 · 64pt 힘 · 3.5pt 피해');
 const output=render(`<game-text:<${key}:힘> <amount_gain:132포인트>를 획득한다.>`,glossary);
 assert.match(output,/data-keyword="kw_0123456789abcdef"/);
 assert.match(output,/game-amount--gain">132pt/);
 assert.match(render('<game-text:<amount_gain:132>포인트를 획득한다.>',glossary),/game-amount--gain">132<\/strong>pt/);
});

test('피해·힘 획득·회복은 각각의 의미 색상 클래스로 표시한다',()=>{
 const output=render('<game-text:<amount_damage:1,181pt> 피해, 힘 <amount_gain:132pt> 획득, <amount_heal:잃은 HP의 30%> 회복>',{});
 assert.match(output,/game-amount--damage">1,181pt/);assert.match(output,/game-amount--gain">132pt/);assert.match(output,/game-amount--heal">잃은 HP의 30%/);
});
test('only explicit state references get tooltips, ordinary 보유/소모 stay plain', () => {
    const output = render(`<game-text:방어막 보유 시 HP를 소모하고 <${key}:서리 방패>를 획득합니다.>`, { [key]: { name: '서리 방패' } });
    assert.equal((output.match(/tooltip-trigger/g) || []).length, 1);
    assert.match(output, /방어막 보유 시 HP를 소모/);
    assert.match(output, /tabindex="0"/);
});
test('generated rendering escapes labels and restricts image paths', () => {
    const output = render(`<game-text:<${key}:A & B> <script>alert(1)</script>>`, { [key]: { icon: 'javascript:alert(1)', color: 'red;display:none' } });
    assert.match(output, /A &amp; B/);
    assert.match(output, /&lt;script&gt;/);
    assert.doesNotMatch(output, /<img|style=/);
});
test('generated state references render verified original and state-card icons inline', () => {
    const original = render(`<game-text:<${key}:임시 봉인>>`, {
        [key]: { icon: 'images/keyword-icons/original/icons_buff_073.png' }
    });
    const stateCard = render(`<game-text:<${key}:상처>>`, {
        [key]: { icon: 'images/dzone/cards/portrait_card_state_skull.png' }
    });
    assert.match(original, /class="tooltip-trigger keyword-iconized"/);
    assert.match(original, /src="images\/keyword-icons\/original\/icons_buff_073\.png"/);
    assert.match(stateCard, /src="images\/dzone\/cards\/portrait_card_state_skull\.png"/);
});
test('missing reference is an error, never a fallback to a same-named keyword', () => {
    assert.throws(() => render(`<game-text:<${key}:죽음 저항>>`, {}), /Missing generated tooltip/);
});

test('원본 피해·실드·광기 색상을 유지하고 중첩 키워드도 안전하게 렌더링한다', () => {
    const output = render(`<game-text:<fmt_bb646d:123> 피해, <fmt_76aac8:456> 실드, <fmt_b6ad65:20> 광기. <fmt_bb646d:<${key}:상처>>>`, { [key]: { name: '상처' } });
    assert.match(output, /data-game-color="#bb646d" style="color:#[a-f0-9]{6}">123/);
    assert.match(output, /data-game-color="#76aac8" style="color:#76aac8">456/);
    assert.match(output, /data-game-color="#b6ad65" style="color:#b6ad65">20/);
    assert.equal((output.match(/tooltip-trigger/g) || []).length, 1);
    assert.doesNotMatch(output, /&lt;fmt_/);
    const unsafe = render('<game-text:<fmt_bb646d:<img src=x onerror=alert(1)>>>', {});
    assert.doesNotMatch(unsafe, /<img/);
    assert.match(unsafe, /&lt;img/);
});

test('원본 색과 키워드 참조를 자동 밝기 보정 없이 그대로 표시한다',()=>{
    const {readableColor}=require('./dzone-richtext.js');
    for(const source of ['#af6bb0','#bb646d','#76aac8','#b6ad65','#000000','#ffffff']){
        const display=readableColor(source);assert.equal(display,source);
        const input={[key]:{name:'효과',color:source,source:{type:'State',id:99}}};
        const output=render(`<game-text:<${key}:효과>>`,input);
        assert(output.includes(`data-keyword="${key}"`));assert(output.includes(`data-game-color="${source}"`));assert(output.includes(`style="color:${display}"`));assert.equal(input[key].color,source);
    }
    assert.equal(readableColor('#ffffff'),'#ffffff');assert.equal(readableColor('red;display:none'),null);
});

test('누락된 인라인 링크는 실제 상태 참조 목록에 있는 대상만 연결한다',()=>{
 const {linkStateReferences}=require('./dzone-richtext.js');const glossary={[key]:{name:'허기(굶주림)',source:{type:'State',id:8}}};
 assert.equal(linkStateReferences('<game-text:허기(굶주림) 1스택>',99,{99:[8]},glossary),'<game-text:<'+key+':허기(굶주림)> 1스택>');
 assert.equal(linkStateReferences('<game-text:허기(굶주림) 1스택>',99,{99:[7]},glossary),'<game-text:허기(굶주림) 1스택>');
 assert.equal(linkStateReferences('<game-text:<'+key+':허기(굶주림)> 1스택>',99,{99:[8]},glossary),'<game-text:<'+key+':허기(굶주림)> 1스택>');
});
test('참조가 있어도 동명 대상이나 단어의 일부는 임의로 연결하지 않는다',()=>{
 const {linkStateReferences}=require('./dzone-richtext.js'),other='kw_fedcba9876543210',glossary={[key]:{name:'힘',source:{type:'State',id:8}},[other]:{name:'힘',source:{type:'State',id:9}}};
 assert.equal(linkStateReferences('<game-text:힘을 얻는다>',99,{99:[8,9]},glossary),'<game-text:힘을 얻는다>');
 delete glossary[other];assert.equal(linkStateReferences('<game-text:힘들어 보인다>',99,{99:[8]},glossary),'<game-text:힘들어 보인다>');
 assert.equal(linkStateReferences('<game-text:힘을 얻는다>',99,{99:[8]},glossary),'<game-text:<'+key+':힘>을 얻는다>');
});
