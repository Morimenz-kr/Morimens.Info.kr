(function (root) {
    'use strict';
    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    // Preserve the requested in-game palette without automatic lightening.
    function readableColor(source) { return /^#[a-f0-9]{6}$/i.test(source||'') ? source.toLowerCase() : null; }
    // Only generator-issued reference keys receive tooltips. Ordinary Korean words
    // (e.g. HP 소모, 방어막 보유) are never matched against the global card glossary.
    function render(source, glossary, transformText = value => value) {
        source=String(source).replace(/(\d[\d,.]*(?:>)*)\s*(?:포인트|점)/g,'$1pt');
        const wrapped = String(source).match(/^<game-text:([\s\S]*)>$/);
        if (!wrapped) return escapeHtml(transformText(source));
        function renderNodes(text, depth = 0) {
            if (depth > 32) throw new Error('Generated game text nesting is too deep');
            let output = '', cursor = 0;
            const regex = /<(kw_[a-f0-9]{16}|fmt_[a-f0-9]{6}|amount_damage|amount_shield|amount_gain|amount_heal):/g;
            for (let match; (match = regex.exec(text));) {
                output += escapeHtml(transformText(text.slice(cursor, match.index)));
                let end = regex.lastIndex, balance = 1;
                for (; end < text.length && balance; end++) {
                    if (text[end] === '<') balance++;
                    if (text[end] === '>') balance--;
                }
                if (balance) return output + escapeHtml(transformText(text.slice(match.index)));
                const label = renderNodes(text.slice(regex.lastIndex, end - 1), depth + 1);
                if (match[1].startsWith('amount_')) {
                    output += '<strong class="game-amount game-amount--' + match[1].slice(7) + '">' + label + '</strong>';
                } else if (match[1].startsWith('fmt_')) {
                    const color = `#${match[1].slice(4)}`;
                    output += `<span class="game-text-color" data-game-color="${color}" style="color:${readableColor(color)}">${label}</span>`;
                } else {
                    const item = glossary?.[match[1]];
                    if (!item) throw new Error(`Missing generated tooltip ${match[1]}`);
                    const icon = /^(?:images\/keyword-icons\/(?:inline|original)\/[a-z0-9_]+\.png|images\/dzone\/cards\/[a-z0-9_-]+\.png)$/.test(item.icon || '')
                        ? `<img class="keyword-icon" src="${escapeHtml(item.icon)}" alt="" aria-hidden="true">` : '';
                    const color = readableColor(item.color) ? ` data-game-color="${item.color}" style="color:${readableColor(item.color)}"` : '';
                    output += `<strong class="tooltip-trigger${icon ? ' keyword-iconized' : ''}" data-keyword="${match[1]}" tabindex="0"${color}>${icon}<span>${label}</span></strong>`;
                }
                cursor = end;
                regex.lastIndex = end;
            }
            return output + escapeHtml(transformText(text.slice(cursor)));
        }
        return renderNodes(wrapped[1]);
    }
    function linkStateReferences(source,stateId,relations,glossary){
        const ids=new Set(relations?.[stateId]||[]);if(!ids.size)return source;
        const candidates=Object.entries(glossary||{}).filter(([,e])=>e.source?.type==='State'&&(ids.has(e.source.id)||e.source.relatedIds?.some(id=>ids.has(id)))&&e.name).sort((a,b)=>b[1].name.length-a[1].name.length);
        if(!candidates.length)return source;
        const names=new Map();
        for(const [key,item]of candidates)names.set(item.name,names.has(item.name)&&names.get(item.name)!==key?null:key);
        for(const [name,key]of names)if(!key)names.delete(name);
        if(!names.size)return source;
        const escapeRegex=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
        const pattern=new RegExp('(?<![가-힣A-Za-z0-9])(?:'+[...names.keys()].map(escapeRegex).join('|')+')(?=(?:으로|에서|에게|[을를이가의은는에로도만와과])(?:\\s|[,.!?「」]|$)|[^가-힣A-Za-z0-9]|$)','g');let changed=false;
        const plain=text=>text.replace(pattern,name=>{changed=true;return '<'+names.get(name)+':'+name+'>';});
        function walk(text,depth=0){if(depth>32)return text;let output='',cursor=0;const tags=/<(kw_[a-f0-9]{16}|fmt_[a-f0-9]{6}|amount_damage|amount_shield|amount_gain|amount_heal):/g;for(let match;(match=tags.exec(text));){output+=plain(text.slice(cursor,match.index));let end=tags.lastIndex,balance=1;while(end<text.length&&balance){if(text[end]==='<')balance++;if(text[end]==='>')balance--;end++;}if(balance)return output+text.slice(match.index);const body=text.slice(tags.lastIndex,end-1);output+='<'+match[1]+':'+(match[1].startsWith('kw_')?body:walk(body,depth+1))+'>';cursor=end;tags.lastIndex=end;}return output+plain(text.slice(cursor));}
        const wrapped=String(source||'').match(/^<game-text:([\s\S]*)>$/),body=walk(wrapped?wrapped[1]:String(source||''));
        return changed?'<game-text:'+body+'>':source;
    }
    const api = { render, readableColor, linkStateReferences };
    if (typeof module !== 'undefined') module.exports = api;
    else root.DzoneRichText = api;
})(typeof window === 'undefined' ? globalThis : window);
