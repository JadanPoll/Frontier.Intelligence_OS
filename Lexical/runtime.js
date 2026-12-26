// Shared FKEN lexical rules. Corpus ranks remain unchanged by user preferences.
globalThis.FKENLexical = (() => {
  const latin = /^(?:\p{Script=Latin}\p{M}*)+(?:['’](?:\p{Script=Latin}\p{M}*)+)*$/u;
  const words = /[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu;
  const normalize = s => String(s).normalize('NFKC').toLowerCase().replace(/’/g,"'");
  function policySet(values) {
    if(!Array.isArray(values)) throw Error('Lexical policy must be a JSON array');
    const out = new Set();
    for(const value of values) {
      if(typeof value !== 'string' || !latin.test(value.trim().normalize('NFKC')))
        throw Error('Lexical policy entries must be single Latin-script words');
      out.add(normalize(value.trim()));
    }
    return out;
  }
  function createLexicon(data, policy = {include:[],exclude:[]}) {
    if(data?.schema !== 'lexical.frequency.v1' || !Array.isArray(data.words))
      throw Error('Invalid frequency lexicon');
    const ranks = new Map(data.words.map((w,i)=>[normalize(w),i+1]));
    const commonForms = policySet(data.commonFormSupplements?.words ?? []);
    const include = policySet(policy.include), exclude = policySet(policy.exclude);
    const rank = word => latin.test(String(word).normalize('NFKC')) ? ranks.get(normalize(word)) ?? Infinity : 0;
    function shouldAccent(word, threshold) {
      if(!threshold || !latin.test(String(word).normalize('NFKC'))) return false;
      const key=normalize(word);
      if(exclude.has(key)) return false;
      if(include.has(key)) return true;
      if(commonForms.has(key)) return false;
      return (ranks.get(key) ?? Infinity) > threshold;
    }
    function* tokens(text) {
      let end=0;
      for(const m of text.matchAll(words)) {
        if(m.index>end) yield {text:text.slice(end,m.index),word:false};
        const r=rank(m[0]);
        yield r===0 ? {text:m[0],word:false} : {text:m[0],word:true,rank:r};
        end=m.index+m[0].length;
      }
      if(end<text.length) yield {text:text.slice(end),word:false};
    }
    function* matches(text, threshold) {
      if(!threshold) return;
      for(const m of text.matchAll(words)) if(shouldAccent(m[0],threshold))
        yield {text:m[0],start:m.index,end:m.index+m[0].length,override:include.has(normalize(m[0]))};
    }
    return {rank,shouldAccent,tokens,matches,size:ranks.size};
  }
  return {createLexicon,normalize};
})();
