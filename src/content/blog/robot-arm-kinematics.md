---
title: "从两个关节开始，理解机械臂正运动学"
description: "用两根连杆、两个角度和一段 TypeScript，算出机械臂末端在平面中的位置。"
date: 2026-12-20
category: "机器人"
tags: ["运动学", "数学", "TypeScript"]
cover: "images/arm-lab.webp"
coverAlt: "三维机械臂模型的肩关节与肘关节"
example: true
---

给定关节角，求末端位置，这就是**正运动学**要回答的问题。先把底座固定，只考虑在同一平面内转动的两根连杆。这样，三维机械臂的一部分运动就可以用两次向量相加来解释。

## 先确定角度的参照物

把肩关节放在原点，向右是 $x$ 轴正向，向上是 $y$ 轴正向。上臂的长度为 $L_1$，前臂的长度为 $L_2$。

- 肩角 $\theta_1$ 从水平正方向量起。
- 肘角 $\theta_2$ 从上臂的延长线量起。
- 两个角度都以逆时针为正方向。

当两个关节角都是零，手臂完全向右伸直。这个姿态会是一个很有用的测试用例。

## 把连杆分解成向量

肘关节的位置只取决于第一根连杆。前臂相对于水平线的角度是 $\theta_1+\theta_2$，因为它也经历了肩关节的旋转。把两段位移相加，得到末端坐标：

$$
\begin{aligned}
x &= L_1\cos\theta_1 + L_2\cos(\theta_1+\theta_2)\\
y &= L_1\sin\theta_1 + L_2\sin(\theta_1+\theta_2)
\end{aligned}
$$

举个具体的例子。假设两根连杆分别长 30 cm 和 20 cm。肩角为 $90^\circ$，肘角为 $-90^\circ$。上臂竖直，前臂向右，末端应落在 $(20,30)$ cm。

## 用 TypeScript 验证

浏览器的三角函数使用弧度。可以在函数入口统一转换，避免在表达式中混用角度和弧度。

```ts
function forward(l1: number, l2: number, shoulder: number, elbow: number) {
  const radians = Math.PI / 180;
  const a = shoulder * radians;
  const b = (shoulder + elbow) * radians;

  return {
    x: l1 * Math.cos(a) + l2 * Math.cos(b),
    y: l1 * Math.sin(a) + l2 * Math.sin(b),
  };
}

console.log(forward(30, 20, 90, -90)); // 约为 { x: 20, y: 30 }
```

### 找出最常见的错误

如果把第二项写成 `Math.cos(elbow * radians)`，肩角为零时，结果可能看起来完全正常。只要转动肩关节，同时保持肘角不变，就能看出问题。所以测试至少要包含一个肩角非零的姿态。

## 再加一个旋转底座

把平面里的水平位移记作 $r$，再让底座绕竖直轴旋转 $\phi$。如果取 $Z$ 轴为竖直方向、底座高度为 $H$，世界坐标就变成：

$$
(X,Y,Z)=(r\cos\phi,\ r\sin\phi,\ H+y)
$$

打开[三维机械臂实验](/tools/arm/)，把肘角调到零，再只改动底座角。此时高度应该保持不变，末端会沿着水平圆弧移动。
