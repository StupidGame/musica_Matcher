import { useState, useEffect } from 'react';
import { searchForRecommendations } from '../api/itunes';
import { analyzeTrends, generateSearchTerms, generateTrendText, scoreCandidates } from '../utils/recommend';

export default function PlaylistScreen({ liked, seenIds, onBack }) {
    const [playlist, setPlaylist] = useState([]);
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState(null);
    const [trends, setTrends] = useState(null);

    // 傾向分析とレコメンド取得
    useEffect(() => {
        const t = analyzeTrends(liked);
        setTrends(t);

        const terms = generateSearchTerms(t);
        searchForRecommendations(terms, 50)
            .then(newSongs => {
                const scored = scoreCandidates(newSongs, liked, seenIds);
                // お気に入り楽曲 + レコメンド楽曲を結合
                const combined = [...liked, ...scored.slice(0, 50 - liked.length)];
                // 重複排除
                const uniqueMap = new Map();
                for (const s of combined) {
                    if (!uniqueMap.has(s.id)) uniqueMap.set(s.id, s);
                }
                setPlaylist(Array.from(uniqueMap.values()));
            })
            .catch(err => {
                console.warn('Playlist generation failed:', err);
                setPlaylist(liked);
            })
            .finally(() => setLoading(false));
    }, [liked, seenIds]);

    const showToast = (msg) => {
        setToast(msg);
        setTimeout(() => setToast(null), 2500);
    };

    const handleCopyList = () => {
        const text = playlist
            .map((s, i) => `${i + 1}. ${s.title} - ${s.artist}`)
            .join('\n');
        navigator.clipboard.writeText(text)
            .then(() => showToast('リストをコピーしました！'))
            .catch(() => showToast('コピーに失敗しました'));
    };

    const handleOpenYouTubeMusic = () => {
        // 各楽曲のYouTube Music検索URLを新しいタブで開く（最初の1曲のみ直接、残りはリスト表示）
        const firstSong = playlist[0];
        if (firstSong) {
            const q = encodeURIComponent(`${firstSong.title} ${firstSong.artist}`);
            window.open(`https://music.youtube.com/search?q=${q}`, '_blank');
        }
        showToast('YouTube Musicで検索を開きました');
    };

    const handleOpenItunes = () => {
        const firstSong = playlist[0];
        if (firstSong) {
            const q = encodeURIComponent(`${firstSong.title} ${firstSong.artist}`);
            window.open(`https://music.apple.com/search?term=${q}`, '_blank');
        }
        showToast('Apple Musicで検索を開きました');
    };

    const trendText = trends ? generateTrendText(trends) : '';
    const maxGenreCount = trends?.topGenres?.[0]?.count || 1;

    return (
        <div className="screen playlist-screen" id="playlist-screen">
            {/* Header */}
            <div className="playlist-header">
                <button className="swipe-back-btn" onClick={onBack}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m15 18-6-6 6-6" />
                    </svg>
                    戻る
                </button>
                <h2 className="playlist-title">あなたのプレイリスト</h2>
            </div>

            {loading ? (
                <div className="loading-container">
                    <div className="loading-spinner" />
                    <p>プレイリストを生成中...</p>
                </div>
            ) : (
                <>
                    {/* 傾向分析 */}
                    {trends && trends.total > 0 && (
                        <div className="playlist-analysis">
                            <h3>🎵 あなたの音楽傾向</h3>
                            <p>{trendText}</p>
                            <div className="genre-bars">
                                {trends.topGenres.slice(0, 5).map(g => (
                                    <div className="genre-bar" key={g.name}>
                                        <span className="genre-bar-label">{g.name}</span>
                                        <div className="genre-bar-fill">
                                            <div
                                                className="genre-bar-fill-inner"
                                                style={{ width: `${(g.count / maxGenreCount) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 楽曲リスト */}
                    <div className="playlist-songs">
                        {playlist.map((song, idx) => (
                            <div
                                className="playlist-song"
                                key={song.id}
                                style={{ animationDelay: `${Math.min(idx * 50, 500)}ms` }}
                            >
                                <span className="playlist-song-num">{idx + 1}</span>
                                <div className="playlist-song-art">
                                    {song.artworkUrlSmall ? (
                                        <img src={song.artworkUrlSmall} alt="" />
                                    ) : (
                                        <div style={{ width: '100%', height: '100%', background: 'var(--color-bg-glass-strong)', borderRadius: 'var(--radius-md)' }} />
                                    )}
                                </div>
                                <div className="playlist-song-info">
                                    <div className="playlist-song-title">{song.title}</div>
                                    <div className="playlist-song-artist">{song.artist}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* エクスポート */}
                    <div className="export-section">
                        <button className="export-btn" onClick={handleOpenYouTubeMusic} id="export-youtube">
                            <div className="export-btn-icon youtube">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M10 15l5.19-3L10 9v6m11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z" />
                                </svg>
                            </div>
                            <div className="export-btn-text">
                                <div className="export-btn-title">YouTube Musicで探す</div>
                                <div className="export-btn-desc">楽曲をYouTube Musicで検索</div>
                            </div>
                        </button>

                        <button className="export-btn" onClick={handleOpenItunes} id="export-itunes">
                            <div className="export-btn-icon itunes">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.293-.563.387-.857.207-2.348-1.435-5.304-1.76-8.785-.964-.335.077-.67-.133-.746-.47-.077-.334.132-.67.47-.745 3.808-.87 7.076-.496 9.712 1.115.293.18.387.563.206.857zM17.81 13.7c-.226.367-.706.482-1.072.257-2.687-1.652-6.785-2.131-9.965-1.166-.413.124-.848-.106-.973-.517-.124-.413.107-.848.518-.972 3.632-1.102 8.147-.568 11.234 1.328.366.225.48.705.258 1.07zm.105-2.835C14.692 8.95 9.375 8.775 6.297 9.71c-.493.15-1.016-.13-1.166-.624-.148-.494.131-1.016.625-1.166C9.2 6.88 15.056 7.08 18.865 9.27c.445.258.592.842.334 1.285-.258.443-.842.59-1.284.332z" />
                                </svg>
                            </div>
                            <div className="export-btn-text">
                                <div className="export-btn-title">Apple Musicで探す</div>
                                <div className="export-btn-desc">楽曲をApple Musicで検索</div>
                            </div>
                        </button>

                        <button className="export-btn" onClick={handleCopyList} id="export-copy">
                            <div className="export-btn-icon copy">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                </svg>
                            </div>
                            <div className="export-btn-text">
                                <div className="export-btn-title">リストをコピー</div>
                                <div className="export-btn-desc">テキスト形式でクリップボードにコピー</div>
                            </div>
                        </button>
                    </div>
                </>
            )}

            {toast && <div className="toast">{toast}</div>}
        </div>
    );
}
