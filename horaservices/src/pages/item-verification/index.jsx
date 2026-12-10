
"use client";

import { useEffect, useState } from "react";
import "../../pages/weblink-gallery/gallery.css";
import CommonImagePopup from "../../components/CommonImagePopup";
import { BASE_URL } from "@/utils/apiconstants";

function DesignImageGallery({ images = [] }) {
    const [selectedIndex, setSelectedIndex] = useState(null);

    const galleryImages = images.map((url, index) => ({
        _id: index,
        type: "image",
        originalUrl: `https://horaservices.com/api/uploads/${url}`,
        thumbnailImageUrl: `https://horaservices.com/api/uploads/${url}`,
    }));

    return (
        <>
            <div
                style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    gap: "6px",
                    width: "100%",
                }}
            >
                {galleryImages.map((item, index) => (
                    <img
                        key={index}
                        src={item.thumbnailImageUrl}
                        alt=""
                        onClick={() => setSelectedIndex(index)}
                        style={{
                            width: "100%",
                            aspectRatio: "1 / 1",
                            objectFit: "cover",
                            cursor: "pointer",
                        }}
                    />
                ))}
            </div>

            <CommonImagePopup
                images={galleryImages}
                selectedIndex={selectedIndex}
                setSelectedIndex={setSelectedIndex}
                onClose={() => setSelectedIndex(null)}
            />
        </>
    );
}

export default function ItemVerification() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [designData, setDesignData] = useState([]);

    useEffect(() => {
        const fetchDesignImages = async () => {
            try {
                setLoading(true);
                setError("");

                const searchParams = new URLSearchParams(window.location.search);

                const orderId = searchParams.get("orderId");
                const designName = searchParams.get("designName");
                const itemNames = searchParams.get("itemNames");

                const apiParams = new URLSearchParams({
                    page: "1",
                    limit: "10000",
                });

                if (orderId) apiParams.set("orderId", orderId);
                if (designName) apiParams.set("designName", designName);
                if (itemNames) apiParams.set("itemNames", itemNames);

                const response = await fetch(
                    `${BASE_URL}/api/decoration/design-images?${apiParams}`
                );

                const result = await response.json();

                if (!response.ok || result.error) {
                    throw new Error(
                        result.message || "Something went wrong"
                    );
                }

                setDesignData(result.data || []);

                console.log("Design Images API Response:", result);

            } catch (err) {
                console.error("API Error:", err);
                setError(err.message || "Failed to fetch design images");
            } finally {
                setLoading(false);
            }
        };

        fetchDesignImages();
    }, []);

    if (loading) return <div>Loading...</div>;

    if (error) return <div style={{ color: "red" }}>{error}</div>;

    // Combine all verified and unverified images from every document
    const allImages = designData.flatMap((design) => [
        ...(design.verifiedImages || []),
        ...(design.unverifiedImages || []),
    ]).flatMap((item) => item.v || []);

    return (
        <div className="photo-container">
            <div className="thumbnail-gallery" style={{ padding: "20px" }}>
                <h4 style={{textAlign:"center"}}>Item Verification</h4>
                {allImages.length === 0 ? (
                    <p>No design images found.</p>
                ) : (
                    <DesignImageGallery images={allImages} />
                )}
            </div>
        </div>
    );
}
