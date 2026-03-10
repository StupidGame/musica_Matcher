import { useState, useCallback, useEffect, useRef } from 'react';
import SwipeCard from './SwipeCard';
import { searchForRecommendations } from '../api/itunes';
import { analyzeTrends, generateSearchTerms, scoreCandidates } from '../utils/recommend';

export default function SwipeScreen({
    initialSongs,
    liked,
    seenIds,
    likedCount,
    onLike,
    onNope,
    onBack,
    onCreateList,
    onReset,
}) {
    const [queue, setQueue] = useState([]);
    const [loadingMore, setLoadingMore] = useState(false);
    const fetchedRef = useRef(false);

    // 初期キューのセットアップ
    useEffect(() => {
        const filtered = initialSongs.filter(s => !seenIds.has(s.id));
        setQueue(filtered);
        fetchedRef.current = false;
    }, [initialSongs, seenIds]);

    // キューが少なくなったらレコメンドで補充
    useEffect(() => {
        if (queue.length < 3 && liked.length >= 2 && !loadingMore && !fetchedRef.current) {
            fetchedRef.current = true;
            setLoadingMore(true);

            const trends = analyzeTrends(liked);
            const terms = generateSearchTerms(trends);

            searchForRecommendations(terms, 30)
                .then(newSongs => {
                    const scored = scoreCandidates(newSongs, liked, seenIds);
                    setQueue(prev => [...prev, ...scored]);
                })
                .catch(err => console.warn('Failed to fetch recommendations:', err))
                .finally(() => {
                    setLoadingMore(false);
                    // 次回も取得できるようにリセット
                    setTimeout(() => { fetchedRef.current = false; }, 5000);
                });
        }
    }, [queue.length, liked, seenIds, loadingMore]);

    const handleSwipe = useCallback((direction) => {
        const currentSong = queue[0];
        if (!currentSong) return;

        setQueue(prev => prev.slice(1));

        if (direction === 'left') {
            onLike(currentSong);
        } else {
            onNope(currentSong);
        }
    }, [queue, onLike, onNope]);

    const handleButtonSwipe = useCallback((direction) => {
        handleSwipe(direction);
    }, [handleSwipe]);

    return (
        <div className="screen swipe-screen" id="swipe-screen">
            {/* Header */}
            <div className="swipe-header">
                <button className="swipe-back-btn" onClick={onBack} id="back-btn">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m15 18-6-6 6-6" />
                    </svg>
                    戻る
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                    <div className="swipe-counter">
                        <span className="heart-icon">♥</span>
                        <span>{likedCount}</span>
                    </div>
                    {likedCount > 0 && (
                        <button
                            className="swipe-back-btn"
                            onClick={onReset}
                            id="reset-btn"
                            title="お気に入りをリセット"
                            style={{ color: 'var(--color-error)', fontSize: 'var(--text-xs)' }}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                                <path d="M3 3v5h5" />
                            </svg>
                            リセット
                        </button>
                    )}
                </div>
            </div>

            {/* Card Stack */}
            <div className="card-stack" id="card-stack">
                {queue.length === 0 ? (
                    <div className="card-stack-empty">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" />
                        </svg>
                        {loadingMore ? (
                            <>
                                <div className="loading-spinner" />
                                <p>レコメンド楽曲を探索中...</p>
                            </>
                        ) : (
                            <>
                                <p>カードがなくなりました</p>
                                <p style={{ fontSize: 'var(--text-sm)' }}>
                                    {likedCount > 0 ? 'リスト作成でプレイリストを生成できます' : '戻って別のキーワードで検索してみよう'}
                                </p>
                            </>
                        )}
                    </div>
                ) : (
                    queue.slice(0, 3)
                        .map((song, idx) => ({ song, idx }))
                        .reverse()
                        .map(({ song, idx }) => (
                            <SwipeCard
                                key={song.id}
                                song={song}
                                onSwipe={handleSwipe}
                                className={idx === 0 ? 'card-front' : idx === 1 ? 'card-behind' : 'card-behind-2'}
                            />
                        ))
                )}
            </div>

            {/* Action Buttons */}
            <div className="swipe-actions">
                <button
                    className="action-btn btn-like"
                    onClick={() => handleButtonSwipe('left')}
                    disabled={queue.length === 0}
                    id="like-btn"
                    title="Like (←)"
                >
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                </button>

                {likedCount >= 1 && (
                    <button
                        className="action-btn btn-list"
                        onClick={onCreateList}
                        id="create-list-btn"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <path d="M12 5v14M5 12h14" />
                        </svg>
                        リスト作成
                    </button>
                )}

                <button
                    className="action-btn btn-nope"
                    onClick={() => handleButtonSwipe('right')}
                    disabled={queue.length === 0}
                    id="nope-btn"
                    title="Not For Me (→)"
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                </button>
            </div>
        </div>
    );
}
