"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";

import {
    EventwallGalleryItemWonderland,
} from "@/components/wonderland/event-wall/EventwallGalleryItem";

import LikeFill from "../../assets/LikedFill.svg";
import Image from "next/image";

const GROUP_SIZE = 6;
const MAX_LOADED_IMAGES = 100;
// 16 groups * 6 items = 96 images max (always under 100)
const MAX_VISIBLE_GROUPS = Math.floor(MAX_LOADED_IMAGES / GROUP_SIZE);

const ImageGrid = ({
    data,
    loading,
    isEventWall,
    handleSelectImage,
    handleImageClick,
    isEditing,
    isSearchMode,
    activeSubFolderId,
    isActualMyPhotos,
    selectedImages,
    setSelectedImages = () => { },
}) => {
    const scrollRef = useRef(null);
    const groupRefs = useRef({});
    const groupHeightsRef = useRef({});
    const visibleGroupsRef = useRef(new Set());

    const totalGroups = Math.ceil((data?.length || 0) / GROUP_SIZE);

    const [visibleGroups, setVisibleGroups] = useState(() => {
        const initialSet = new Set();
        const initialCount = Math.min(
            MAX_VISIBLE_GROUPS,
            Math.ceil((data?.length || 0) / GROUP_SIZE)
        );
        for (let i = 0; i < initialCount; i++) {
            initialSet.add(i);
        }
        visibleGroupsRef.current = initialSet;
        return initialSet;
    });

    const getBlockType = (index) => {
        const pos = index % 6;

        if (pos <= 2) return "small";
        if (pos === 3) return "big";
        if (pos === 4) return "small-right-top";
        return "small-right-bottom";
    };

    const getEstimatedGroupHeight = useCallback((groupIndex) => {
        if (groupHeightsRef.current[groupIndex]) {
            return groupHeightsRef.current[groupIndex];
        }
        const known = Object.values(groupHeightsRef.current);
        if (known.length > 0) {
            return known.reduce((sum, val) => sum + val, 0) / known.length;
        }
        return 420;
    }, []);

    const updateVisibleWindow = useCallback(() => {
        if (!totalGroups) {
            visibleGroupsRef.current = new Set();
            setVisibleGroups(new Set());
            return;
        }

        // Save real heights of currently rendered groups
        for (let i = 0; i < totalGroups; i++) {
            if (!visibleGroupsRef.current.has(i)) continue;
            const el = groupRefs.current[i];
            if (el && el.offsetHeight > 50) {
                groupHeightsRef.current[i] = el.offsetHeight;
            }
        }

        const container = scrollRef.current;
        const containerRect = container?.getBoundingClientRect();

        const isInnerScroll =
            container && container.scrollHeight > container.clientHeight + 4;

        const targetCenterY =
            isInnerScroll && containerRect
                ? containerRect.top + containerRect.height / 2
                : window.innerHeight / 2;

        let closestGroup = 0;
        let minDistance = Infinity;

        for (let i = 0; i < totalGroups; i++) {
            const el = groupRefs.current[i];
            if (!el) continue;

            const rect = el.getBoundingClientRect();
            const elCenterY = rect.top + rect.height / 2;
            const dist = Math.abs(elCenterY - targetCenterY);

            if (dist < minDistance) {
                minDistance = dist;
                closestGroup = i;
            }
        }

        const halfWindow = Math.floor(MAX_VISIBLE_GROUPS / 2);
        let start = Math.max(0, closestGroup - halfWindow);
        let end = Math.min(totalGroups - 1, start + MAX_VISIBLE_GROUPS - 1);
        start = Math.max(0, end - MAX_VISIBLE_GROUPS + 1);

        const prev = visibleGroupsRef.current;
        let isSame = prev.size === end - start + 1;
        if (isSame) {
            for (let i = start; i <= end; i++) {
                if (!prev.has(i)) {
                    isSame = false;
                    break;
                }
            }
        }

        if (!isSame) {
            const next = new Set();
            for (let i = start; i <= end; i++) {
                next.add(i);
            }
            visibleGroupsRef.current = next;
            setVisibleGroups(next);
        }
    }, [totalGroups]);

    useEffect(() => {
        if (!data?.length || loading) return;

        Object.keys(groupRefs.current).forEach((key) => {
            if (Number(key) >= totalGroups) {
                delete groupRefs.current[key];
                delete groupHeightsRef.current[key];
            }
        });

        const initialNext = new Set();
        const count = Math.min(MAX_VISIBLE_GROUPS, totalGroups);
        for (let i = 0; i < count; i++) {
            initialNext.add(i);
        }
        visibleGroupsRef.current = initialNext;
        setVisibleGroups(initialNext);

        const container = scrollRef.current;
        let rafId = null;

        const handleScrollOrResize = () => {
            if (rafId !== null) return;
            rafId = requestAnimationFrame(() => {
                rafId = null;
                updateVisibleWindow();
            });
        };

        if (container) {
            container.addEventListener("scroll", handleScrollOrResize, {
                passive: true,
            });
        }
        window.addEventListener("scroll", handleScrollOrResize, { passive: true });
        window.addEventListener("resize", handleScrollOrResize, { passive: true });

        return () => {
            if (container) {
                container.removeEventListener("scroll", handleScrollOrResize);
            }
            window.removeEventListener("scroll", handleScrollOrResize);
            window.removeEventListener("resize", handleScrollOrResize);
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
            }
        };
    }, [data?.length, totalGroups, loading, updateVisibleWindow]);

    if (loading || !data?.length) return null;

    return (
        <div
            ref={scrollRef}
            style={{
                height: "100%",
                overflowY: "auto",
                width: "100%",
                position: "relative",
            }}
        >
            <div className="event-virtual-grid">
                {Array.from({ length: totalGroups }).map((_, groupIndex) => {
                    const startIndex = groupIndex * GROUP_SIZE;
                    const groupItems = data.slice(startIndex, startIndex + GROUP_SIZE);

                    const isVisible = visibleGroups.has(groupIndex);
                    const placeholderHeight = getEstimatedGroupHeight(groupIndex);

                    return (
                        <div
                            key={groupIndex}
                            data-group={groupIndex}
                            ref={(element) => {
                                if (element) {
                                    groupRefs.current[groupIndex] = element;
                                } else {
                                    delete groupRefs.current[groupIndex];
                                }
                            }}
                            className="event-virtual-group"
                        >
                            {isVisible ? (
                                <div className="event-image-grid">
                                    {groupItems.map((thumbnail, localIndex) => {
                                        const indexOnPage = startIndex + localIndex;
                                        const type = getBlockType(indexOnPage);

                                        const hasAnyLike = isEventWall
                                            ? parseInt(thumbnail?.likeCounts) > 0
                                            : thumbnail?.likedBy?.length > 0;

                                        return (
                                            <div
                                                key={
                                                    thumbnail.stableKey ||
                                                    thumbnail._id ||
                                                    indexOnPage
                                                }
                                                className={`grid-item ${type}`}
                                                style={{
                                                    cursor: "pointer",
                                                    position: "relative",
                                                    backgroundColor: "transparent",
                                                    display: "grid",
                                                }}
                                                onClick={() => {
                                                    if (isEditing) {
                                                        handleSelectImage(thumbnail._id);
                                                    } else {
                                                        handleImageClick(indexOnPage);
                                                    }
                                                }}
                                            >
                                                <div
                                                    className="image-wrapper"
                                                    style={{ position: "relative" }}
                                                >
                                                    {!isEditing && hasAnyLike && (
                                                        <div
                                                            style={{
                                                                position: "absolute",
                                                                top: "5px",
                                                                left: "8px",
                                                                zIndex: 10,
                                                            }}
                                                        >
                                                            <Image
                                                                src={LikeFill}
                                                                alt="liked"
                                                                width={16}
                                                                height={16}
                                                            />
                                                        </div>
                                                    )}

                                                    {isEditing &&
                                                        !isSearchMode &&
                                                        activeSubFolderId &&
                                                        !isActualMyPhotos && (
                                                            <input
                                                                type="checkbox"
                                                                className="image-checkbox"
                                                                checked={selectedImages.includes(
                                                                    thumbnail._id
                                                                )}
                                                                onChange={(e) => {
                                                                    if (e.target.checked) {
                                                                        setSelectedImages((prev) => [
                                                                            ...prev,
                                                                            thumbnail._id,
                                                                        ]);
                                                                    } else {
                                                                        setSelectedImages((prev) =>
                                                                            prev.filter(
                                                                                (id) => id !== thumbnail._id
                                                                            )
                                                                        );
                                                                    }
                                                                }}
                                                                onClick={(e) => e.stopPropagation()}
                                                            />
                                                        )}

                                                    <EventwallGalleryItemWonderland
                                                        isVideo={thumbnail.type === "video"}
                                                        thumbnail={thumbnail}
                                                        indexOnPage={indexOnPage}
                                                        isEventWall={isEventWall}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div
                                    className="event-virtual-placeholder"
                                    style={{ height: `${placeholderHeight}px`, width: "100%" }}
                                />
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default ImageGrid;