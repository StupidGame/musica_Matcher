import { useState, useCallback } from 'react';
import SearchScreen from './components/SearchScreen';
import SwipeScreen from './components/SwipeScreen';
import PlaylistScreen from './components/PlaylistScreen';
import { searchSongs } from './api/itunes';
import { useAppState } from './hooks/useAppState';

export default function App() {
    const [screen, setScreen] = useState('search'); // 'search' | 'swipe' | 'playlist'
    const [songs, setSongs] = useState([]);
    const { liked, noped, seenIds, likedCount, addLiked, addNoped, resetState } = useAppState();

    const handleSearch = useCallback(async (query) => {
        const results = await searchSongs(query, 50);
        if (results.length === 0) {
            alert('楽曲が見つかりませんでした。別のキーワードで試してみてください。');
            return;
        }
        // 既に見た曲を除外
        const fresh = results.filter(s => !seenIds.has(s.id));
        setSongs(fresh.length > 0 ? fresh : results);
        setScreen('swipe');
    }, [seenIds]);

    const handleLike = useCallback((song) => {
        addLiked(song);
    }, [addLiked]);

    const handleNope = useCallback((song) => {
        addNoped(song);
    }, [addNoped]);

    const handleBack = useCallback(() => {
        setScreen('search');
    }, []);

    const handleCreateList = useCallback(() => {
        setScreen('playlist');
    }, []);

    const handleBackFromPlaylist = useCallback(() => {
        setScreen('swipe');
    }, []);

    const handleReset = useCallback(() => {
        if (window.confirm('お気に入りをリセットして最初からやり直しますか？')) {
            resetState();
            setSongs([]);
            setScreen('search');
        }
    }, [resetState]);

    return (
        <div className="app">
            {/* Header */}
            <header className="app-header">
                <div className="app-logo">
                    Musica<span>Matcher</span>
                </div>
            </header>

            {/* Screens */}
            {screen === 'search' && (
                <SearchScreen onSearch={handleSearch} />
            )}

            {screen === 'swipe' && (
                <SwipeScreen
                    initialSongs={songs}
                    liked={liked}
                    seenIds={seenIds}
                    likedCount={likedCount}
                    onLike={handleLike}
                    onNope={handleNope}
                    onBack={handleBack}
                    onCreateList={handleCreateList}
                    onReset={handleReset}
                />
            )}

            {screen === 'playlist' && (
                <PlaylistScreen
                    liked={liked}
                    seenIds={seenIds}
                    onBack={handleBackFromPlaylist}
                />
            )}
        </div>
    );
}
