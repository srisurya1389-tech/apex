# APEX TYRE LAB — Simple 36-Slide Presentation Script

**Deck File:** `APEX_TYRE_LAB_SIMPLE_36_SLIDES.pptx` (36 Slides · Simple English · Flowcharts, Trees & Bar Graphs)  
**Project Title:** *Applied Linear Algebra & Matrix Decomposition for Formula 1 Tyre Degradation & Telemetry Analysis*

*(These exact notes are also embedded inside PowerPoint Presenter View for every slide 1–36.)*

---

### Slide 01 — Title Slide
> "Good morning everyone. Our project is titled Applied Linear Algebra and Matrix Decomposition for Formula 1 Tyre Degradation and Telemetry Analysis, built under the platform name APEX TYRE LAB. In simple words, our app takes raw F1 race laps and car telemetry, cleans out messy pit stops, uses Linear Algebra like SVD, Eigenvalues, Matrices, and Vectors to calculate tyre wear, and predicts the fastest pit-stop strategy."

### Slide 02 — What Happens to F1 Tyres in a Race?
> "In Formula 1, tyres lose grip every lap because of heat and road friction. Soft tyres are fast early on but wear quickly, while Hard tyres last longer. However, fuel also burns off each lap—making the car lighter and faster by about 0.035 seconds per lap—which hides the real tyre wear in raw lap times."

### Slide 03 — Why Do We Need Linear Algebra in F1?
> "Instead of guessing, pit-wall engineers solve four core problems with Linear Algebra: finding tyre wear slopes with SVD regression, comparing 8 drivers using Eigen-PCA, mapping corner sharpness with Vectors, and rotating track layouts with 3x3 Matrices."

### Slide 04 — Platform Tree: Everything Inside APEX TYRE LAB
> "Look at this visual tree diagram. At the top is APEX TYRE LAB, branching cleanly into 7 focused pages—from the Command Center with our 3D car all the way to Reports & PDF Export—backed underneath by all 10 tested Linear Algebra modules."

### Slide 05 — Problem 1: Why Raw Race Data Is Messy
> "If you feed raw race laps straight into a chart, three issues break your numbers: pit stops and Safety Cars create huge spikes, different telemetry units span vastly different ranges, and real F1 internet feeds can go offline."

### Slide 06 — Problem 2: Why Standard Matrix Equations Break
> "Even after cleaning data, classical textbook least squares (X^T X)^-1 fails in real F1 stints because columns are correlated—squaring condition number kappa from 53,000 to over 2.8 billion—and in a single stint, tyre age plus fuel equals a constant, making the matrix singular."

### Slide 07 — Project Objectives in Simple Words
> "Our project has three main goals: collect and clean real F1 data reliably, use all 10 Linear Algebra modules accurately without math shortcuts, and visualize every calculation in an easy-to-read F1 dashboard."

### Slide 08 — System Architecture Flowchart
> "This block diagram shows how our full-stack system runs. The React & Three.js website handles filters and charts in your browser, sends requests to our Python FastAPI math server using NumPy and SciPy, and pulls historical data from FastF1, OpenF1, or our offline SQLite/Supabase cache."

### Slide 09 — Step-by-Step Data Cleaning Funnel
> "Every lap passes through three clean gates before any math runs: first acquisition from FastF1 or simulation, second physical bounds validation in validation.py so missing sensors stay null, and third our 3-sigma MAD outlier filter."

### Slide 10 — End-to-End Math Pipeline Flowchart
> "Follow the arrows from left to right: picking a race triggers data cleaning, which branches into three mathematical engines—Tyre Wear OLS, Driver PCA, and Strategy Cost Optimization—producing interactive charts, the 3D car replay, and instant PDF downloads."

### Slide 11 — All 10 Syllabus Modules Covered (Bar Chart View)
> "This horizontal bar chart gives an honest summary of all 59 syllabus topics across our 10 modules. Red bars show the 30 topics running directly inside our live website dashboards, while blue bars show the 29 topics preserved on our backend API and PDF report generator."

### Slide 12 — Module 1: Vectors, Dot & Cross Products
> "Module 1 deals with vectors. In APEX TYRE LAB, we convert latitude and longitude points into metric 2D vectors. Using vector norms gives us Silverstone's exact length of 5,877.8 meters, and taking a 2D/3D cross product finds corner sharpness and guides our 3D car along the track."

### Slide 13 — Module 2: Vector Spaces, Rank & Independence
> "Module 2 teaches linear independence and matrix rank. Look at the bar graph: a 5-variable tyre model needs Rank 5 to solve cleanly. Inside a single stint, Tyre Age plus Fuel Left equals a constant—so one column is a duplicate, dropping rank from 5 to 4 and triggering our UI warning."

### Slide 14 — Module 3: Matrices, Covariance & Correlation
> "Module 3 focuses on matrices and matrix multiplication. By standardizing driver statistics into matrix Z and multiplying Z^T Z divided by N, we build a 5x5 Correlation Heatmap. You can immediately see dark red +0.95 between Pace Consistency and Degradation Slope."

### Slide 15 — Module 4: Linear Transformations (3×3 Map Matrices)
> "Module 4 covers linear transformations. On our Circuit Intelligence page, moving the Rotation or Scale slider multiplies every track point by a centered 3x3 matrix—so the track spins cleanly around its middle point without flying off the screen or changing real track kilometers."

### Slide 16 — Module 5: Linear Systems & Gaussian Elimination
> "Module 5 is solving Ax = b systems. When users turn on our Poly L-squared curve in Tyre Degradation Lab, TypeScript builds 3 equations from lap times and solves them live via Gaussian Elimination. All five textbook solvers—including LU, Jacobi, and Gauss-Seidel—are also verified in our backend."

### Slide 17 — Module 6: Eigenvalues & Eigenvectors in PCA
> "Module 6 brings Eigenvalues and Eigenvectors to life inside Performance Intelligence. Instead of staring at 5 separate columns for 8 drivers, eigh(R) finds two hidden principal axes. Just two eigenvalues—2.40 and 0.57—explain an incredible 99% of all differences between the 8 drivers."

### Slide 18 — Modules 7 & 8: Theory of Equations (Roots, Vieta & Sturm)
> "Modules 7 and 8 study polynomial equations. On the backend, we check Vieta's rules linking coefficients to sums and products of roots, shift equations, calculate root bounds, and run Sturm sequences to count exact real roots in any interval—keeping these pure math tools safely separate from noisy tyre regressions."

### Slide 19 — Module 9: Reciprocal Equations & True F1 Speed
> "Module 9 covers reciprocal equations whose roots appear in pairs (r, 1/r), solved by substituting y = x + 1/x. In motorsport, lap speed is the reciprocal of lap time—so true average speed across a race is the Harmonic Mean, not a simple arithmetic average."

### Slide 20 — Module 10: Singular Value Decomposition (SVD)
> "Module 10 is Singular Value Decomposition—the hero of our entire math engine. SVD splits any rectangular data matrix A into three parts U, Sigma, and V-transpose. It powers stable tyre wear slopes without matrix inversion, and its squared singular values divided by N equal our PCA eigenvalues with zero error."

### Slide 21 — How Tyre Wear Forecast Bands Work (MAD + Student-t)
> "Putting our outlier gate and SVD regression together: we remove 4 noisy spikes at Silverstone, fit separate wear lines per compound so Medium (+0.0429) doesn't mix with Hard (+0.0099), and use left singular vectors U with finite-sample Student-t tables to draw widening 5-lap forecast bands."

### Slide 22 — Braking G-Forces & Pit-Stop Cost Graph
> "In Telemetry Lab, taking the spatial derivative of speed calculates a peak braking deceleration of 1.48 G at Silverstone. Then in Strategy Simulator, summing every lap's wear time plus pit-stop time creates this crossing graph—proving 1-Stop wins whenever pit loss exceeds 18.9 seconds."

### Slide 23 — Dashboard View 1: Command Center & 3D F1 Car
> "Here is our live Command Center screen. At the top, dropdown filters control the entire app. Below sit four KPI cards, our compound wear curve, driver comparison bars, an AI Pit-Wall Advisor, and on the right, our permanent Three.js 3D F1 car driving around Silverstone."

### Slide 24 — Dashboard View 2: Tyre Degradation Lab
> "On Tyre Degradation Lab, users can toggle outlier removal on or off with one checkbox, switch on the Gaussian polynomial curve, compare Medium versus Hard slopes side by side, and inspect model residual errors."

### Slide 25 — Dashboard View 3: Telemetry Lab
> "Telemetry Lab lets users inspect Speed, Throttle, Brake, RPM, Gear, and DRS across track distance, overlay a rival driver to spot exact braking deltas, apply moving-average smoothing, and view OpenF1 pit and weather data."

### Slide 26 — Dashboard View 4: Circuit Intelligence
> "Circuit Intelligence plots 14 official Formula 1 layouts colored from blue corners to red straights. Moving the top sliders runs our centered 3x3 matrix multiplication smoothly without distorting real track length or corner curvature."

### Slide 27 — Dashboard View 5: Race Strategy Simulator
> "Strategy Simulator automatically fills in the fitted Soft, Medium, and Hard wear slopes from Tyre Lab. Engineers customize pit stops and lap counts, then simulate full race time, undercut crossover charts, and pit-loss sensitivity—clearly badged SIMULATION."

### Slide 28 — Dashboard View 6 & 7: Driver PCA & PDF Reports
> "Performance Intelligence lets users toggle driver variables and watch Correlation Heatmaps, Eigenvalues, and 2D k-Means driver clusters update instantly. Reports and Exports turns everything into a structured CSV or a styled multi-section ReportLab PDF."

### Slide 29 — Results 1: Why Compound Separation Matters
> "These two bar charts summarize our biggest statistical finding at Silverstone. On the left, mixing Medium and Hard tyres together drops fit accuracy R-squared to just 0.027. Separating them jumps accuracy to 0.895 on Medium and 0.791 for Multivariate OLS—cleanly exposing Medium wearing 4 times faster than Hard."

### Slide 30 — Results 2: PCA Accuracy, Track Geometry & Strategy
> "Across our other modules: Eigenvalue and SVD PCA agree perfectly with zero error while keeping 99% of grid information in 2 dimensions; GeoJSON projection measures Silverstone within 0.2% of official FIA length; braking hits 1.48 G; and Strategy Simulator finds a 2.58-second win for 1-Stop."

### Slide 31 — Quality Testing & Verification Scorecard
> "Look at the verification bar chart: all 55 backend Python tests passed in 20 seconds including exact hand-checked linear algebra identities, all 10 math modules passed, all 7 React UI pages built with zero errors, and Chrome headless testing confirmed zero console errors or mobile layout issues."

### Slide 32 — Real-World & Classroom Applications
> "This platform works both on the pit wall—for strategy comparison, braking telemetry audits, and circuit curvature scoring—and inside Linear Algebra classrooms, where students see SVD, Gaussian Elimination, and 3x3 transformations working on real F1 data."

### Slide 33 — Future Scope & Next Upgrades
> "Looking forward, we can upgrade three main areas: adding random Monte Carlo Safety Car simulations to Strategy Simulator, streaming live WebSocket telemetry during active races with multi-user Supabase accounts, and racing multiple ghost cars simultaneously in our 3D Replay view."

### Slide 34 — Honest Engineering Limitations
> "Every model has limits, and we state ours honestly: within a single stint, tyre age and fuel move together causing exact collinearity; strategy predictions are deterministic simulations without dirty air; live FastF1 requires internet access; and Modules 7 to 9 live on our backend API rather than the main race UI."

### Slide 35 — Conclusion: Math That Drives Real Performance
> "To conclude, Applied Linear Algebra and Matrix Decomposition for Formula 1 Tyre Degradation and Telemetry Analysis proves that matrix math isn't just textbook exercises—it solves real engineering problems. From Thin SVD regression and Gaussian elimination to 3x3 track matrices and 99% Eigen-PCA, every piece of APEX TYRE LAB is tested, visual, and ready."

### Slide 36 — Thank You — Questions & Discussion
> "Thank you very much to our respected faculty and evaluators for your time and attention. I would be happy to demonstrate the live dashboard or answer any questions about our Linear Algebra implementations."
