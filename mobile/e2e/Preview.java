import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.util.Arrays;
import java.util.Base64;
import javax.imageio.ImageIO;

/** Prints small copies of the screenshots, so that they can be read from the log of the run alone. */
class Preview {
    public static void main(String[] args) throws Exception {
        var files = new File(args[0]).listFiles((dir, name) -> name.endsWith(".png"));
        Arrays.sort(files);
        for (var file : files) {
            var image = ImageIO.read(file);
            if (image == null) continue;
            int width = 360;
            int height = image.getHeight() * width / image.getWidth();
            var small = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
            var graphics = small.createGraphics();
            graphics.setRenderingHint(
                    RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            // In two steps: one big step skips thin lines.
            var half = new BufferedImage(width * 2, height * 2, BufferedImage.TYPE_INT_RGB);
            var first = half.createGraphics();
            first.setRenderingHint(
                    RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
            first.drawImage(image, 0, 0, width * 2, height * 2, null);
            graphics.drawImage(half, 0, 0, width, height, null);
            var out = new ByteArrayOutputStream();
            ImageIO.write(small, "jpg", out);
            System.out.println("PREVIEW " + file.getName() + " "
                    + Base64.getEncoder().encodeToString(out.toByteArray()));
        }
    }
}
