
import { NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

export default function Navbar() {
    const { user, logout } = useAuth()

    return (
        <header className="shop-header">
            <nav className="shop-navbar">
                <NavLink to="/" className="shop-brand">
                    <span className="brand-icon">S</span>
                    <span>
                        Shop<span className="brand-highlight">In</span>
                    </span>
                </NavLink>

                <div className="shop-menu">
                    <NavLink to="/" end>
                        Beranda
                    </NavLink>

                    <NavLink to="/cart" className="cart-link">
                        <span aria-hidden="true">🛒</span>
                        Keranjang
                    </NavLink>
                </div>

                {user ? (
                    <div className="shop-user">
                        <span className="user-avatar" aria-hidden="true">
                            👤
                        </span>

                        <span className="shop-user-name">
                            {user.name}
                            {user.role === 'admin' && ' (admin)'}
                        </span>

                        <button
                            type="button"
                            className="logout-button"
                            onClick={logout}
                        >
                            Keluar
                        </button>
                    </div>
                ) : (
                    <NavLink to="/login" className="login-link">
                        Masuk
                    </NavLink>
                )}
            </nav>
        </header>
    )
}
