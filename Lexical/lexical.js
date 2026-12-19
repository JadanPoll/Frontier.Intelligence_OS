// Frequency rank is a corpus statistic, not a measure of conceptual importance.
export function createLexicon(data) {
  if(data.schema !== 'lexical.frequency.v1' || !Array.isArray(data.words)) throw Error('Invalid frequency lexicon');
  const ranks = new Map(data.words.map((word,i)=>[word,i+1]));
  const rank = word => !/^\p{Script=Latin}+(?:['’]\p{Script=Latin}+)*$/u.test(word.normalize('NFKC')) ? 0 : ranks.get(word.normalize('NFKC').toLowerCase().replace(/’/g,"'")) ?? Infinity;
  function* tokens(text) {
    const re=/\p{Script=Latin}+(?:['’]\p{Script=Latin}+)*/gu;
    let end=0;
    for(const match of text.matchAll(re)){
      if(match.index>end)yield {text:text.slice(end,match.index),word:false};
      yield {text:match[0],word:true,rank:rank(match[0])};
      end=match.index+match[0].length;
    }
    if(end<text.length)yield {text:text.slice(end),word:false};
  }
  return {rank,tokens,size:ranks.size};
}
