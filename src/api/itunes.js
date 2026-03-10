// iTunes Search API クライアント

const ITUNES_BASE = '/api/itunes/search';

/**
 * iTunes Search API で楽曲を検索 (より柔軟な検索アルゴリズム)
 * @param {string} rawTerm - 検索キーワード
 * @param {number} limit - 取得件数 (最大200)
 * @returns {Promise<Array>} 正規化された楽曲リスト
 */
export async function searchSongs(rawTerm, limit = 50) {
    let term = rawTerm.replace(/　/g, ' ').trim();
    if (!term) return [];

    const allSongs = [];
    const seenIds = new Set();

    // 1. まず通常の「曲」検索と「アルバム」検索を並列で実行
    const [songResults, albumResults] = await Promise.all([
        performSearch(term, 'song', Math.max(15, limit)),
        performSearch(term, 'album', 3) // コンピレーションアルバムなどを拾うため上位3件を取得
    ]);

    // 通常検索結果を追加
    for (const song of songResults) {
        if (!seenIds.has(song.id)) {
            seenIds.add(song.id);
            allSongs.push(song);
        }
    }

    // 十分な曲数がすでに集まっていれば終了
    if (allSongs.length >= limit) {
        return allSongs.slice(0, limit);
    }

    // 2. アルバムが見つかった場合、そのアルバム内の全楽曲を取得 (柔軟な検索のキモ)
    if (albumResults.length > 0) {
        const albumIds = albumResults.map(a => a.collectionId).filter(Boolean);
        if (albumIds.length > 0) {
            try {
                const lookupSongs = await fetchSongsFromAlbums(albumIds);
                for (const song of lookupSongs) {
                    if (!seenIds.has(song.id)) {
                        seenIds.add(song.id);
                        allSongs.push(song);
                    }
                }
            } catch (e) {
                console.warn('Failed to lookup album tracks:', e);
            }
        }
    }

    return allSongs.slice(0, limit);
}

async function performSearch(term, entity, limit) {
    const params = new URLSearchParams({
        term,
        media: 'music',
        entity,
        limit: String(limit),
        lang: 'ja_jp',
        country: 'JP',
    });

    const res = await fetch(`${ITUNES_BASE}?${params}`);
    if (!res.ok) throw new Error(`iTunes API error: ${res.status}`);

    const data = await res.json();
    if (entity === 'album') {
        return data.results || [];
    }
    return (data.results || []).map(normalizeSong);
}

// アルバムIDのリストからそこに含まれる全楽曲を取得
async function fetchSongsFromAlbums(albumIds) {
    const params = new URLSearchParams({
        id: albumIds.join(','),
        entity: 'song',
        lang: 'ja_jp',
        country: 'JP',
    });

    // Apple Music/iTunesのlookup APIを使用
    // viteプロキシ(ITUNES_BASEが/api/itunes/searchの場合)を考慮し、ドメインを直接叩くかプロキシを通すか検討
    // itunes.jsの構成から、/api/itunes/lookup というエンドポイントが必要だが
    // プロキシ設定がない可能性があるため、直接叩くかエンドポイントを変更
    // vite.config.jsを見ると '^/api/itunes': { target: 'https://itunes.apple.com', rewrite: ... } となっているはず
    // ここでは /api/itunes/lookup を利用する
    const res = await fetch(`/api/itunes/lookup?${params}`);
    if (!res.ok) throw new Error(`iTunes Lookup API error: ${res.status}`);

    const data = await res.json();
    return (data.results || [])
        .filter(item => item.wrapperType === 'track')
        .map(normalizeSong);
}

/**
 * ジャンル/アーティスト名で追加の楽曲を検索（レコメンド用）
 * @param {string[]} terms - 検索キーワード群
 * @param {number} limitPerTerm - 各キーワードあたりの取得件数
 * @returns {Promise<Array>} 正規化された楽曲リスト（重複排除済み）
 */
export async function searchForRecommendations(terms, limitPerTerm = 30) {
    const allSongs = [];
    const seenIds = new Set();

    for (const term of terms.slice(0, 5)) {
        try {
            const songs = await searchSongs(term, limitPerTerm);
            for (const song of songs) {
                if (!seenIds.has(song.id)) {
                    seenIds.add(song.id);
                    allSongs.push(song);
                }
            }
        } catch (e) {
            console.warn(`Recommendation search failed for "${term}":`, e);
        }
    }

    return allSongs;
}

/**
 * iTunes API レスポンスをアプリ内フォーマットに正規化
 */
function normalizeSong(item) {
    return {
        id: String(item.trackId),
        title: item.trackName || 'Unknown',
        artist: item.artistName || 'Unknown Artist',
        album: item.collectionName || '',
        genre: item.primaryGenreName || '',
        artworkUrl: item.artworkUrl100
            ? item.artworkUrl100.replace('100x100', '600x600')
            : null,
        artworkUrlSmall: item.artworkUrl100 || null,
        previewUrl: item.previewUrl || null,
        trackViewUrl: item.trackViewUrl || null,
        releaseDate: item.releaseDate || null,
        durationMs: item.trackTimeMillis || 0,
    };
}
