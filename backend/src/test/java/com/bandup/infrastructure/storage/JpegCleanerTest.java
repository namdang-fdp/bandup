package com.bandup.infrastructure.storage;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;

public class JpegCleanerTest {
    private static final String PLACE = "GPS 21.0285,105.8542";

    /** A picture with an EXIF part, a comment and a second file after its end. */
    public static byte[] photo(int width, int height, boolean progressive) throws IOException {
        var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        var pen = image.createGraphics();
        pen.setColor(Color.PINK);
        pen.fillOval(0, 0, width, height);
        pen.dispose();
        var writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        var options = writer.getDefaultWriteParam();
        if (progressive) options.setProgressiveMode(ImageWriteParam.MODE_DEFAULT);
        var plain = new ByteArrayOutputStream();
        try (var out = ImageIO.createImageOutputStream(plain)) {
            writer.setOutput(out);
            writer.write(null, new IIOImage(image, null, null), options);
        }
        byte[] file = plain.toByteArray();
        var photo = new ByteArrayOutputStream();
        photo.write(file, 0, 2);
        part(photo, 0xE1, "Exif\0\0" + PLACE);
        part(photo, 0xE1, "http://ns.adobe.com/xap/1.0/\0" + PLACE);
        part(photo, 0xFE, PLACE);
        photo.write(file, 2, file.length - 2);
        photo.write(PLACE.getBytes(StandardCharsets.ISO_8859_1));
        return photo.toByteArray();
    }

    private static void part(ByteArrayOutputStream out, int marker, String text) {
        byte[] bytes = text.getBytes(StandardCharsets.ISO_8859_1);
        out.write(0xFF);
        out.write(marker);
        out.write((bytes.length + 2) >> 8);
        out.write((bytes.length + 2) & 0xFF);
        out.writeBytes(bytes);
    }

    @Test
    void dropsEverythingButThePicture() throws IOException {
        for (boolean progressive : new boolean[] {false, true}) {
            byte[] photo = photo(64, 40, progressive);
            assertThat(new String(photo, StandardCharsets.ISO_8859_1)).contains(PLACE);
            var clean = JpegCleaner.clean(photo).orElseThrow();
            assertThat(clean.width()).isEqualTo(64);
            assertThat(clean.height()).isEqualTo(40);
            assertThat(new String(clean.bytes(), StandardCharsets.ISO_8859_1))
                    .doesNotContain("GPS", "Exif", "adobe.com");

            var before = ImageIO.read(new ByteArrayInputStream(photo));
            var after = ImageIO.read(new ByteArrayInputStream(clean.bytes()));
            for (int x = 0; x < 64; x += 7)
                assertThat(after.getRGB(x, 20)).isEqualTo(before.getRGB(x, 20));
            assertThat(JpegCleaner.clean(clean.bytes()).orElseThrow().bytes())
                    .isEqualTo(clean.bytes());
        }
    }

    @Test
    void refusesWhatIsNoCompletePicture() throws IOException {
        byte[] photo = JpegCleaner.clean(photo(64, 40, false)).orElseThrow().bytes();
        for (int length = 0; length < photo.length; length += 3)
            assertThat(JpegCleaner.clean(Arrays.copyOf(photo, length))).as("%d", length).isEmpty();
        assertThat(JpegCleaner.clean("<svg onload=alert(1)>".getBytes())).isEmpty();
        assertThat(JpegCleaner.clean(photo(6_001, 1, false))).isEmpty();
    }
}
