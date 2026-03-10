// レコメンドエンジン — ジャンル・アーティスト傾向ベースのスコアリング

/**
 * お気に入り楽曲の傾向を分析
 * @param {Array} likedSongs - お気に入り楽曲リスト
 * @returns {Object} 傾向分析結果
 */
export function analyzeTrends(likedSongs) {
    const genreCount = {};
    const artistCount = {};

    for (const song of likedSongs) {
        // ジャンル集計
        if (song.genre) {
            genreCount[song.genre] = (genreCount[song.genre] || 0) + 1;
        }
        // アーティスト集計
        if (song.artist) {
            artistCount[song.artist] = (artistCount[song.artist] || 0) + 1;
        }
    }

    // ソート済みランキング
    const topGenres = Object.entries(genreCount)
        .sort((a, b) => b[1] - a[1])
        .map(([name, count]) => ({ name, count, pct: count / likedSongs.length }));

    const topArtists = Object.entries(artistCount)
        .sort((a, b) => b[1] - a[1])
        .map(([name, count]) => ({ name, count, pct: count / likedSongs.length }));

    return { topGenres, topArtists, total: likedSongs.length };
}

/**
 * 傾向からレコメンド用の検索キーワードを生成
 * @param {Object} trends - analyzeTrends の結果
 * @returns {string[]} 検索キーワードリスト
 */
export function generateSearchTerms(trends) {
    const terms = [];

    // トップジャンルをキーワードとして使用
    for (const g of trends.topGenres.slice(0, 3)) {
        terms.push(g.name);
    }

    // トップアーティストの関連検索
    for (const a of trends.topArtists.slice(0, 3)) {
        terms.push(a.name);
    }

    return terms;
}

/**
 * 未表示楽曲をスコアリングしてソート
 * @param {Array} candidates - 候補楽曲リスト
 * @param {Array} likedSongs - お気に入り楽曲リスト
 * @param {Set} seenIds - 表示済みID
 * @returns {Array} スコア順にソートされた楽曲リスト
 */
export function scoreCandidates(candidates, likedSongs, seenIds) {
    const trends = analyzeTrends(likedSongs);
    const genreWeights = {};
    const artistWeights = {};

    for (const g of trends.topGenres) {
        genreWeights[g.name] = g.pct;
    }
    for (const a of trends.topArtists) {
        artistWeights[a.name] = a.pct * 1.5; // アーティスト一致は重みを高く
    }

    const scored = candidates
        .filter(song => !seenIds.has(song.id))
        .map(song => {
            let score = 0;

            // ジャンルマッチ
            if (song.genre && genreWeights[song.genre]) {
                score += genreWeights[song.genre] * 3;
            }

            // アーティストマッチ
            if (song.artist && artistWeights[song.artist]) {
                score += artistWeights[song.artist] * 5;
            }

            // 少しランダム性を加える
            score += Math.random() * 0.3;

            return { ...song, _score: score };
        })
        .sort((a, b) => b._score - a._score);

    return scored;
}

/**
 * 傾向分析テキストを生成
 * @param {Object} trends - analyzeTrends の結果
 * @returns {string} 日本語の傾向説明テキスト
 */
export function generateTrendText(trends) {
    if (trends.total === 0) return 'まだ十分なデータがありません。';

    const parts = [];

    if (trends.topGenres.length > 0) {
        const top = trends.topGenres[0];
        parts.push(`${top.name}系の曲が特に好きみたい`);
        if (trends.topGenres.length > 1) {
            parts.push(`${trends.topGenres[1].name}もけっこう気に入ってる`);
        }
    }

    if (trends.topArtists.length > 0 && trends.topArtists[0].count >= 2) {
        parts.push(`${trends.topArtists[0].name}がお気に入りアーティスト`);
    }

    return parts.join('。') + '。';
}
