import { themes, type ThemeId, type Palette } from "@/src/lib/theme";
import { StyleSheet, View } from "react-native";
import { useTheme } from "@/src/components/ThemeProvider";

function SakuraTree({ small = false }: { small?: boolean }) {
  return (
    <View
      style={{
        width: 98,
        height: 115,
        transform: [{ scale: small ? 0.72 : 1 }],
        transformOrigin: "bottom center",
      }}
    >
      <View
        style={{
          position: "absolute",
          width: 7,
          height: 65,
          bottom: 0,
          left: 47,
          backgroundColor: "#79506A",
          borderRadius: 5,
          transform: [{ rotate: "-7deg" }],
        }}
      />
      {[-38, 38].map((angle) => (
        <View
          key={angle}
          style={{
            position: "absolute",
            width: 4,
            height: 42,
            bottom: 31,
            left: angle < 0 ? 35 : 59,
            backgroundColor: "#79506A",
            borderRadius: 4,
            transform: [{ rotate: `${angle}deg` }],
          }}
        />
      ))}
      {[
        { left: 4, top: 29 },
        { left: 46, top: 27 },
        { left: 23, top: 8 },
        { left: 26, top: 38 },
      ].map((position, index) => (
        <View
          key={index}
          style={{
            position: "absolute",
            ...position,
            width: 48,
            height: 42,
            borderRadius: 25,
            backgroundColor: index % 2 ? "#F8BDD7" : "#FBD3E5",
          }}
        />
      ))}
      {[
        { left: 15, top: 40 },
        { left: 42, top: 22 },
        { left: 66, top: 42 },
        { left: 41, top: 53 },
        { left: 21, top: 58 },
        { left: 58, top: 65 },
      ].map((position, index) => (
        <View
          key={index}
          style={{ position: "absolute", ...position, width: 13, height: 13 }}
        >
          {[0, 72, 144, 216, 288].map((angle) => (
            <View
              key={angle}
              style={{
                position: "absolute",
                left: 4,
                top: 0,
                width: 5,
                height: 8,
                borderRadius: 4,
                backgroundColor: "#FFF1F8",
                transformOrigin: "center bottom",
                transform: [{ rotate: `${angle}deg` }],
              }}
            />
          ))}
          <View
            style={{
              position: "absolute",
              left: 5,
              top: 6,
              width: 3,
              height: 3,
              borderRadius: 2,
              backgroundColor: "#D88BAA",
            }}
          />
        </View>
      ))}
    </View>
  );
}

// A local illustration stays crisp and works without loading a remote photo.
export function CampLandscape({ themeId }: { themeId?: ThemeId } = {}) {
  const current = useTheme();
  const theme = themeId ?? current.theme;
  const colors = themes[theme];
  const styles = createStyles(colors);

  return (
    <View pointerEvents="none" accessible={false} style={styles.sky}>
      <View
        style={[
          styles.sun,
          theme === "sunset" && {
            top: 45,
            width: 90,
            height: 90,
            borderRadius: 45,
          },
        ]}
      />
      <View
        style={[
          styles.peak,
          { left: -65, bottom: 25, borderBottomColor: colors.peakBack },
        ]}
      />
      <View
        style={[
          styles.peak,
          { left: 65, bottom: 0, borderBottomColor: colors.peakMiddle },
        ]}
      />
      <View
        style={[
          styles.peak,
          { right: -100, bottom: -20, borderBottomColor: colors.peakFront },
        ]}
      />
      <View
        style={[
          styles.ridge,
          {
            left: -70,
            backgroundColor: colors.ridgeBack,
            transform: [{ rotate: "14deg" }],
          },
        ]}
      />
      <View
        style={[
          styles.ridge,
          {
            right: -80,
            bottom: -100,
            backgroundColor: colors.ridgeFront,
            transform: [{ rotate: "-14deg" }],
          },
        ]}
      />
      {theme === "spring" ? (
        <>
          <View style={{ position: "absolute", right: 52, bottom: -3 }}>
            <SakuraTree small />
          </View>
          <View style={{ position: "absolute", right: -10, bottom: -3 }}>
            <SakuraTree />
          </View>
          {Array.from({ length: 12 }, (_, index) => (
            <View
              key={index}
              style={{
                position: "absolute",
                right: 18 + ((index * 29) % 190),
                top: 12 + ((index * 19) % 115),
                width: 7,
                height: 4,
                borderTopLeftRadius: 5,
                borderBottomRightRadius: 5,
                backgroundColor: index % 2 ? "#FFF6FA" : "#EFB3CE",
                transform: [{ rotate: `${index * 37}deg` }],
              }}
            />
          ))}
        </>
      ) : (
        (theme === "summer"
          ? [0, 1, 2, 3, 4, 5, 6]
          : theme === "ocean"
            ? [0, 2, 4]
            : [0, 1, 2, 3, 4]
        ).map((index) => (
          <View
            key={index}
            style={{
              position: "absolute",
              right: index * 25 - 5,
              bottom: -3,
              alignItems: "center",
              transform: [{ scale: 0.7 + index * 0.12 }],
            }}
          >
            <View
              style={[
                styles.treeTop,
                theme === "winter" && { borderBottomColor: colors.white },
                (theme === "autumn" || theme === "lavender") && {
                  width: 28,
                  height: 28,
                  borderLeftWidth: 0,
                  borderRightWidth: 0,
                  borderBottomWidth: 0,
                  borderRadius: 14,
                  backgroundColor: colors.peakFront,
                },
              ]}
            />
            <View
              style={[
                styles.treeTop,
                {
                  marginTop: -19,
                  borderLeftWidth: 18,
                  borderRightWidth: 18,
                  borderBottomWidth: 30,
                },
              ]}
            />
            <View
              style={{ width: 4, height: 9, backgroundColor: colors.trees }}
            />
          </View>
        ))
      )}
      {theme === "ocean" ? (
        <View
          style={{
            position: "absolute",
            left: 0,
            bottom: 0,
            width: "65%",
            height: 22,
            backgroundColor: colors.peakBack,
            borderTopRightRadius: 70,
          }}
        />
      ) : null}
      {theme === "winter"
        ? Array.from({ length: 18 }, (_, i) => (
            <View
              key={i}
              style={{
                position: "absolute",
                left: (i * 47) % 330,
                top: 12 + ((i * 31) % 130),
                width: 3,
                height: 3,
                borderRadius: 2,
                backgroundColor: colors.white,
              }}
            />
          ))
        : null}
      {theme === "spring" || theme === "lavender"
        ? [0, 1, 2, 3, 4, 5].map((i) => (
            <View
              key={i}
              style={{
                position: "absolute",
                left: 24 + i * 24,
                bottom: 5 + (i % 3) * 7,
                width: 5,
                height: 5,
                borderRadius: 3,
                backgroundColor: colors.sun,
              }}
            />
          ))
        : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    sky: {
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: colors.sky,
      overflow: "hidden",
    },
    sun: {
      position: "absolute",
      width: 65,
      height: 65,
      borderRadius: 40,
      right: 38,
      top: 20,
      backgroundColor: colors.sun,
    },
    peak: {
      position: "absolute",
      width: 0,
      height: 0,
      borderLeftWidth: 150,
      borderRightWidth: 150,
      borderBottomWidth: 180,
      borderLeftColor: "transparent",
      borderRightColor: "transparent",
    },
    ridge: {
      position: "absolute",
      width: 380,
      height: 160,
      borderRadius: 100,
      bottom: -95,
    },
    treeTop: {
      width: 0,
      height: 0,
      borderLeftWidth: 13,
      borderRightWidth: 13,
      borderBottomWidth: 28,
      borderLeftColor: "transparent",
      borderRightColor: "transparent",
      borderBottomColor: colors.trees,
    },
  });
