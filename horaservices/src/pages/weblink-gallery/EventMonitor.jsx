
"use client";

import { useEffect, useState } from "react";

const EventwallMemoryMonitor = () => {
    const [stats, setStats] = useState({
        domImages: 0,
        loadedImages: 0,
        memoryMB: 0,
    });



    useEffect(() => {
        const calculateMemory = () => {
            const images = [
                ...document.querySelectorAll(
                    ".event-lazy-image-actual-img"
                ),
            ];

            const loadedImages = images.filter(
                (img) => img.complete && img.naturalWidth > 0
            );

            // Individual image dimensions and estimated memory
            console.table(
                loadedImages.map((img) => ({
                    src: img.currentSrc,
                    width: img.naturalWidth,
                    height: img.naturalHeight,
                    decodedMB: (
                        (img.naturalWidth * img.naturalHeight * 4) /
                        (1024 * 1024)
                    ).toFixed(2),
                }))
            );

            const totalBytes = loadedImages.reduce(
                (total, img) =>
                    total + img.naturalWidth * img.naturalHeight * 4,
                0
            );

            setStats({
                domImages: images.length,
                loadedImages: loadedImages.length,
                memoryMB: totalBytes / (1024 * 1024),
            });
        };

        calculateMemory();

        const interval = setInterval(calculateMemory, 1000);

        return () => clearInterval(interval);
    }, []);


    return (
        <div
            style={{
                position: "fixed",
                bottom: 20,
                right: 20,
                zIndex: 999999,
                background: "#171717",
                color: "#fff",
                padding: "14px 18px",
                borderRadius: 12,
                fontSize: 13,
                minWidth: 220,
                boxShadow: "0 4px 15px rgba(0,0,0,0.3)",
            }}
        >
            <div style={{ fontWeight: "bold", marginBottom: 10 }}>
                Eventwall Live Monitor
            </div>

            <div>DOM Images: {stats.domImages}</div>
            <div>Loaded Images: {stats.loadedImages}</div>

            <div style={{ marginTop: 10 }}>
                Estimated Image Memory:
            </div>

            <div
                style={{
                    fontSize: 25,
                    fontWeight: "bold",
                    color: "#4ade80",
                    marginTop: 3,
                }}
            >
                {stats.memoryMB.toFixed(2)} MB
            </div>

            <div style={{ fontSize: 10, color: "#aaa", marginTop: 6 }}>
                Approx. decoded image memory
            </div>
        </div>
    );
};

export default EventwallMemoryMonitor;
