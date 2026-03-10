import { useState, useCallback, useEffect } from 'react';

const STORAGE_KEY = 'musica_matcher_state';

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                liked: parsed.liked || [],
                noped: parsed.noped || [],
                seenIds: new Set(parsed.seenIds || []),
            };
        }
    } catch (e) {
        console.warn('Failed to load state:', e);
    }
    return { liked: [], noped: [], seenIds: new Set() };
}

function saveState(state) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            liked: state.liked,
            noped: state.noped,
            seenIds: Array.from(state.seenIds),
        }));
    } catch (e) {
        console.warn('Failed to save state:', e);
    }
}

/**
 * アプリ状態管理フック
 * お気に入り/Not For Me/表示済みをlocalStorageに永続化
 */
export function useAppState() {
    const [state, setState] = useState(loadState);

    // 状態変更時に永続化
    useEffect(() => {
        saveState(state);
    }, [state]);

    const addLiked = useCallback((song) => {
        setState(prev => {
            const newSeenIds = new Set(prev.seenIds);
            newSeenIds.add(song.id);
            return {
                ...prev,
                liked: [...prev.liked, song],
                seenIds: newSeenIds,
            };
        });
    }, []);

    const addNoped = useCallback((song) => {
        setState(prev => {
            const newSeenIds = new Set(prev.seenIds);
            newSeenIds.add(song.id);
            return {
                ...prev,
                noped: [...prev.noped, song],
                seenIds: newSeenIds,
            };
        });
    }, []);

    const markSeen = useCallback((songId) => {
        setState(prev => {
            const newSeenIds = new Set(prev.seenIds);
            newSeenIds.add(songId);
            return { ...prev, seenIds: newSeenIds };
        });
    }, []);

    const resetState = useCallback(() => {
        setState({ liked: [], noped: [], seenIds: new Set() });
        localStorage.removeItem(STORAGE_KEY);
    }, []);

    return {
        liked: state.liked,
        noped: state.noped,
        seenIds: state.seenIds,
        likedCount: state.liked.length,
        addLiked,
        addNoped,
        markSeen,
        resetState,
    };
}
