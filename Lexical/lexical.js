// Frequency rank is a corpus statistic, not a measure of conceptual importance.
const latinWord = /^(?:\p{Script=Latin}\p{M}*)+(?:['’](?:\p{Script=Latin}\p{M}*)+)*$/u;
const normalize = word => word.normalize('NFKC').toLowerCase().replace(/’/g,"'");
export function createLexicon(data) {
  if(data.schema !== 'lexical.frequency.v1' || !Array.isArray(data.words)) throw Error('Invalid frequency lexicon');
  const ranks = new Map(data.words.map((word,i)=>[word,i+1]));
  const rank = word => latinWord.test(word.normalize('NFKC')) ? ranks.get(normalize(word)) ?? Infinity : 0;
  function* tokens(text) {
    const re=/[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu;
    let end=0;
    for(const match of text.matchAll(re)){
      if(match.index>end)yield {text:text.slice(end,match.index),word:false};
      const r=rank(match[0]);
      yield r===0 ? {text:match[0],word:false} : {text:match[0],word:true,rank:r};
      end=match.index+match[0].length;
    }
    if(end<text.length)yield {text:text.slice(end),word:false};
  }
  return {rank,tokens,size:ranks.size};
}
