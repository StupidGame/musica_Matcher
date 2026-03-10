import { tokenize, parseQuery, getItunesQueryStrings, evaluateAST } from '../utils/searchParser';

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

    const tokens = tokenize(term);
    const ast = parseQuery(tokens);
    const queries = getItunesQueryStrings(ast);

    if (queries.length === 0) return [];

    const allSongs = [];
    const seenIds = new Set();

    // 全ての OR 条件のクエリを並列で検索
    const searchPromises = queries.map(async (q) => {
        const [songResults, albumResults] = await Promise.all([
            performSearch(q, 'song', Math.max(15, limit)),
            performSearch(q, 'album', 3)
        ]);

        let results = [...songResults];

        if (albumResults.length > 0) {
            const albumIds = albumResults.map(a => a.collectionId).filter(Boolean);
            if (albumIds.length > 0) {
                try {
                    const lookupSongs = await fetchSongsFromAlbums(albumIds);
                    results = [...results, ...lookupSongs];
                } catch (e) {
                    console.warn('Failed to lookup album tracks:', e);
                }
            }
        }
        return results;
    });

    const resultsArray = await Promise.all(searchPromises);

    for (const results of resultsArray) {
        for (const song of results) {
            if (!seenIds.has(song.id)) {
                seenIds.add(song.id);
                // ここで AST を使って NOT や AND、完全一致などの厳密なフィルタリングを行う
                if (evaluateAST(ast, song)) {
                    allSongs.push(song);
                }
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
